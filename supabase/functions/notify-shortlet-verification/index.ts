import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, ch =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch] as string));

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  let claimedBookingId: number | null = null;
  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const publishable = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
    const resend = Deno.env.get("RESEND_API_KEY") || "";
    if (!url || !service || !publishable || !resend) {
      return json({ error: "Shortlet verification email service is not configured." }, 503);
    }

    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

    const userClient = createClient(url, publishable, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(auth.slice(7));
    if (authError || !authData.user) return json({ error: "Invalid admin session." }, 401);

    const { data: adminRow, error: adminError } = await admin.from("admin_users")
      .select("id").eq("id", authData.user.id).maybeSingle();
    if (adminError) throw adminError;
    if (!adminRow) return json({ error: "Admin access required." }, 403);

    const body = await req.json().catch(() => ({}));
    const bookingId = Number(body.booking_id);
    if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
      return json({ error: "A valid booking ID is required." }, 400);
    }

    const { data: booking, error: bookingError } = await admin.from("bookings")
      .select("id,customer_name,customer_email,property_id,check_in,check_out,guests,verification_token,owner_availability_status,verification_email_sent_at")
      .eq("id", bookingId).maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking) return json({ error: "Booking not found." }, 404);
    if (booking.owner_availability_status !== "available") {
      return json({ error: "The property owner must confirm availability before guest verification is requested." }, 409);
    }
    if (booking.verification_email_sent_at) {
      return json({ success: true, email_sent: true, already_sent: true });
    }
    if (!booking.customer_email) {
      return json({ success: true, email_sent: false, message: "No customer email is saved for this booking." });
    }
    if (!booking.verification_token) {
      return json({ error: "This booking has no guest-verification token. Do not send a payment request until this is resolved." }, 409);
    }

    // Atomically claim the email send so repeated admin clicks do not send duplicates.
    const sentAt = new Date().toISOString();
    const { data: claimed, error: claimError } = await admin.from("bookings")
      .update({ verification_email_sent_at: sentAt })
      .eq("id", bookingId).is("verification_email_sent_at", null)
      .select("id").maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) return json({ success: true, email_sent: true, already_sent: true });

    claimedBookingId = bookingId;
    const verificationUrl = "https://sourcestays.com.ng/verify.html?token=" +
      encodeURIComponent(booking.verification_token);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + resend, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Source Stays <bookings@sourcestays.com.ng>",
        to: [booking.customer_email],
        subject: "Please complete your guest verification | Source Stays",
        html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#26332d;line-height:1.65">
          <h2 style="color:#123f32">Good news, ${esc(booking.customer_name)}!</h2>
          <p>The property owner has confirmed availability for your requested shortlet dates.</p>
          <p><strong>Booking reference:</strong> ${booking.id}<br>
          <strong>Check-in:</strong> ${esc(booking.check_in)}<br>
          <strong>Check-out:</strong> ${esc(booking.check_out)}<br>
          <strong>Guests:</strong> ${Number(booking.guests || 1)}</p>
          <p>To continue, please complete your secure guest verification using the button below. Our team will review your submission. Payment will only be requested after verification is approved.</p>
          <p><a href="${esc(verificationUrl)}" style="display:inline-block;background:#14543f;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Complete guest verification</a></p>
          <p>If the button does not open, copy this link into your browser:<br><a href="${esc(verificationUrl)}">${esc(verificationUrl)}</a></p>
          <p>If you have questions, reply to this email or contact Source Stays.</p>
          <p>Thank you for choosing Source Stays.</p>
        </div>`
      })
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Resend shortlet verification email failed:", detail);
      await admin.from("bookings").update({ verification_email_sent_at: null }).eq("id", bookingId);
      claimedBookingId = null;
      return json({ error: "Email delivery failed. You can retry from the admin dashboard.", email_sent: false }, 502);
    }

    claimedBookingId = null;
    return json({ success: true, email_sent: true, already_sent: false });
  } catch (error) {
    if (claimedBookingId !== null) {
      // Release the send claim after unexpected failures so an admin can retry.
      try {
        const url = Deno.env.get("SUPABASE_URL") || "";
        const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
        if (url && service) {
          const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
          await admin.from("bookings").update({ verification_email_sent_at: null }).eq("id", claimedBookingId);
        }
      } catch (_) { /* Keep the original error. */ }
    }
    console.error("Shortlet verification notification error:", error);
    return json({ error: error instanceof Error ? error.message : "Notification failed." }, 500);
  }
});
