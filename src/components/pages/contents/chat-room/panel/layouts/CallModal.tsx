import React from "react";
import { Phone, Video, Maximize2, Minimize2 } from "lucide-react";

interface CallModalProps {
  show: boolean;
  callType: "voice" | "video" | null;
  onlineUsers: string[];
  username: string;
  onCancel: () => void;
  onStartCall: (callType: "voice" | "video") => void;
}

const CallModal: React.FC<CallModalProps> = ({
  show,
  callType,
  onlineUsers,
  username,
  onCancel,
  onStartCall,
}) => {
  const [isMinimized, setIsMinimized] = React.useState(false);

  if (!show || !callType) return null;

  const targetUsers = onlineUsers.filter((user) => user !== username);

  return (
    <div className={`fixed ${isMinimized ? "w-64 h-12" : "inset-0 bg-black/50 flex items-center justify-center"} z-50`}>
      <div className={`bg-white/20 backdrop-blur-lg border border-white/30 rounded-2xl p-8 w-full max-w-md mx-4 ${isMinimized ? "h-12" : ""}`}>
        <div className="flex justify-end">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 hover:bg-white/10 rounded-full transition-colors"
          >
            {isMinimized ? (
              <Maximize2 className="h-6 w-6 text-white" />
            ) : (
              <Minimize2 className="h-6 w-6 text-white" />
            )}
          </button>
        </div>
        {!isMinimized && (
          <div className="flex flex-col items-center space-y-6">
            <div className="bg-gradient-to-br from-rose-400 to-amber-200 p-4 rounded-full">
              {callType === "video" ? (
                <Video className="h-10 w-10 text-white" />
              ) : (
                <Phone className="h-10 w-10 text-white" />
              )}
            </div>
            <h3 className="text-xl font-semibold text-white">
              Starting {callType === "video" ? "Video" : "Voice"} Call
            </h3>
            <p className="text-white/80 text-center">
              Calling {targetUsers.join(", ") || "No users available"}
            </p>
            <div className="flex space-x-4">
              <button
                onClick={onCancel}
                className="bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-400/50 rounded-full px-6 py-2 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => onStartCall(callType)}
                className={`${
                  callType === "video"
                    ? "bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-400/50"
                    : "bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-400/50"
                } rounded-full px-6 py-2 transition-colors`}
              >
                Start Call
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CallModal;