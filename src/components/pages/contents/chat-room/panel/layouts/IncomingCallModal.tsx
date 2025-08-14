import React from "react";
import { Phone, Video } from "lucide-react";

interface IncomingCall {
  from: string;
  callId: string;
  callType: "voice" | "video";
}

interface IncomingCallModalProps {
  incomingCall: IncomingCall | null;
  onAccept: () => void;
  onDecline: () => void;
}

const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
  incomingCall,
  onAccept,
  onDecline,
}) => {
  if (!incomingCall) return null;

  const handleAccept = () => {
    console.log("Modal: Accepting call from", incomingCall.from);
    onAccept();
  };

  const handleDecline = () => {
    console.log("Modal: Declining call from", incomingCall.from);
    onDecline();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white/20 backdrop-blur-lg border border-white/30 rounded-2xl p-6 max-w-sm w-full mx-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-green-400/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            {incomingCall.callType === "video" ? (
              <Video className="w-8 h-8 text-blue-400" />
            ) : (
              <Phone className="w-8 h-8 text-green-400" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            Incoming {incomingCall.callType === "video" ? "Video" : "Voice"}{" "}
            Call
          </h3>
          <p className="text-white/70 mb-6">
            <span className="font-medium">{incomingCall.from}</span> is calling
            you
          </p>
          <div className="flex space-x-3">
            <button
              onClick={handleDecline}
              className="flex-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-400/50 rounded-lg py-3 px-4 transition-colors"
            >
              Decline
            </button>
            <button
              onClick={handleAccept}
              className="flex-1 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-400/50 rounded-lg py-3 px-4 transition-colors"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallModal;
