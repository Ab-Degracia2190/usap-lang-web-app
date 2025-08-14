import React from "react";
import { Phone, Video, MoreVertical } from "lucide-react";

interface ChatHeaderProps {
  isConnected: boolean;
  onlineUsers: string[];
  onVoiceCall: () => void;
  onVideoCall: () => void;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  isConnected,
  onlineUsers,
  onVoiceCall,
  onVideoCall,
}) => {
  return (
    <div className="flex items-center justify-between p-4 border-b border-white/20 bg-white/5">
      <div className="flex items-center">
        <h2 className="font-semibold text-white">Chat Room</h2>
        <span className="ml-2 text-xs text-white/60">
          {isConnected ? "Connected" : "Disconnected"}
        </span>
      </div>
      <div className="flex items-center space-x-3">
        <button
          onClick={onVoiceCall}
          className="p-2 hover:bg-white/10 rounded-full transition-colors"
          disabled={!isConnected || onlineUsers.length <= 1}
          title={
            onlineUsers.length <= 1
              ? "Need at least 2 users for voice call"
              : "Start voice call"
          }
        >
          <Phone
            className={`h-5 w-5 ${
              !isConnected || onlineUsers.length <= 1
                ? "text-white/50"
                : "text-white hover:text-green-300"
            }`}
          />
        </button>
        <button
          onClick={onVideoCall}
          className="p-2 hover:bg-white/10 rounded-full transition-colors"
          disabled={!isConnected || onlineUsers.length <= 1}
          title={
            onlineUsers.length <= 1
              ? "Need at least 2 users for video call"
              : "Start video call"
          }
        >
          <Video
            className={`h-5 w-5 ${
              !isConnected || onlineUsers.length <= 1
                ? "text-white/50"
                : "text-white hover:text-blue-300"
            }`}
          />
        </button>
        <MoreVertical className="h-5 w-5 text-white cursor-pointer hover:text-white/70" />
      </div>
    </div>
  );
};

export default ChatHeader;