import React from "react";
import { Phone, Video, PhoneOff } from "lucide-react";

interface CallStatusBarProps {
  callStatus: "idle" | "calling" | "in-call" | "incoming";
  callType: "voice" | "video" | null;
  callParticipants: string[] | undefined;
  username: string;
  onEndCall?: () => void; // Add onEndCall as an optional prop
}

const CallStatusBar: React.FC<CallStatusBarProps> = ({
  callStatus,
  callType,
  callParticipants,
  username,
  onEndCall,
}) => {
  if (callStatus === "idle") return null;

  return (
    <div className="px-4 py-2 bg-blue-500/20 border-b border-white/20">
      <div className="flex items-center justify-between">
        {callStatus === "calling" && (
          <div className="flex items-center text-blue-300">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-300 mr-2"></div>
            <span className="text-sm">
              {callType === "video" ? "Video Calling..." : "Calling..."}
            </span>
          </div>
        )}
        {callStatus === "in-call" && (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center text-green-300">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse mr-2"></div>
              <span className="text-sm">
                {callType === "video" ? "Video" : "Voice"} call active with{" "}
                {(callParticipants ?? []).filter((p) => p !== username).join(", ") || "Unknown"}
              </span>
            </div>
            {onEndCall && (
              <button
                onClick={onEndCall}
                className="p-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-full transition-colors"
                title="End Call"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        {callStatus === "incoming" && (
          <div className="flex items-center text-yellow-300">
            {callType === "video" ? (
              <Video className="w-4 h-4 mr-2 animate-pulse" />
            ) : (
              <Phone className="w-4 h-4 mr-2 animate-pulse" />
            )}
            <span className="text-sm">Incoming {callType} call...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default CallStatusBar;