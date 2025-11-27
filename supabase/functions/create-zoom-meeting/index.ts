import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// --- CORRECCIÓN 1: Declaramos Deno globalmente para evitar el error de TS ---
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ZoomMeetingRequest {
  topic: string;
  start_time?: string;
  duration?: number;
  agenda?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const ZOOM_ACCOUNT_ID = Deno.env.get("ZOOM_ACCOUNT_ID");
    const ZOOM_CLIENT_ID = Deno.env.get("ZOOM_CLIENT_ID");
    const ZOOM_CLIENT_SECRET = Deno.env.get("ZOOM_CLIENT_SECRET");

    if (!ZOOM_ACCOUNT_ID || !ZOOM_CLIENT_ID || !ZOOM_CLIENT_SECRET) {
      return new Response(
        JSON.stringify({
          error: "Zoom credentials not configured",
          message: "Please configure ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, and ZOOM_CLIENT_SECRET",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const tokenUrl = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${ZOOM_ACCOUNT_ID}`;
    const authHeader = btoa(`${ZOOM_CLIENT_ID}:${ZOOM_CLIENT_SECRET}`);

    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      return new Response(
        JSON.stringify({
          error: "Failed to get Zoom access token",
          details: errorData,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    const { topic, start_time, duration = 90, agenda }: ZoomMeetingRequest = await req.json();

    const isInstantMeeting = !start_time;
    const meetingType = isInstantMeeting ? 1 : 2;

    const meetingData: any = {
      topic: topic || "Sesión Virtual",
      type: meetingType,
      duration: duration,
      agenda: agenda || "Clase virtual",
      settings: {
        host_video: true,
        participant_video: true,
        join_before_host: false,
        mute_upon_entry: true,
        watermark: false,
        use_pmi: false,
        approval_type: 2,
        audio: "both",
        auto_recording: "none",
        alternative_hosts: "",
        waiting_room: true,
      },
    };

    if (!isInstantMeeting) {
      meetingData.start_time = start_time;
      meetingData.timezone = "America/Lima";
    }

    const createMeetingResponse = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(meetingData),
    });

    if (!createMeetingResponse.ok) {
      const errorData = await createMeetingResponse.text();
      return new Response(
        JSON.stringify({
          error: "Failed to create Zoom meeting",
          details: errorData,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const meeting = await createMeetingResponse.json();

    return new Response(
      JSON.stringify({
        id: meeting.id,
        join_url: meeting.join_url,
        start_url: meeting.start_url,
        password: meeting.password,
        topic: meeting.topic,
        start_time: meeting.start_time || null,
        duration: meeting.duration,
        type: meetingType,
        is_instant: isInstantMeeting,
        encrypted_password: meeting.encrypted_password,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) { // --- CORRECCIÓN 2: Tipamos error como 'any' ---
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: error.message || String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});