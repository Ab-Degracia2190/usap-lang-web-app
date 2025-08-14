import React from "react";
import { Paperclip } from "lucide-react";

interface Message {
  id: number;
  text: string;
  sender: string;
  isSelf: boolean;
  time: string;
  attachment?: {
    type: "image" | "voice" | "file";
    name: string;
    data: string;
    duration?: number;
  };
}

interface MessageComponentProps {
  messages: Message[];
  username: string;
}

const MessageComponent: React.FC<MessageComponentProps> = ({
  messages,
  username,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.length === 0 ? (
        <div className="text-center text-white/60 mt-8">
          <p>Welcome, {username}!</p>
          <p>No messages yet. Start the conversation!</p>
        </div>
      ) : (
        messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.isSelf ? "justify-end" : "justify-start"}`}
          >
            {!msg.isSelf && (
              <div className="flex-shrink-0 h-8 w-8 rounded-full bg-white/20 flex items-center justify-center mr-3">
                <span className="text-xs text-white font-semibold">
                  {msg.sender.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex flex-col max-w-xs md:max-w-md">
              <div
                className={`p-3 rounded-2xl break-words whitespace-pre-wrap ${
                  msg.isSelf
                    ? "bg-rose-500 text-white self-end"
                    : "bg-white/90 text-gray-800"
                }`}
              >
                {!msg.isSelf && (
                  <p className="text-xs font-semibold mb-1 text-gray-600">
                    {msg.sender}
                  </p>
                )}

                {msg.attachment && (
                  <div className="mb-2">
                    {msg.attachment.type === "image" ? (
                      <img
                        src={msg.attachment.data}
                        alt={msg.attachment.name}
                        className="max-w-full max-h-48 rounded-lg cursor-pointer"
                        onClick={() =>
                          window.open(msg.attachment!.data, "_blank")
                        }
                      />
                    ) : msg.attachment.type === "voice" ? (
                      <div className="flex items-center space-x-2 p-2 bg-black/10 rounded-lg">
                        <audio controls className="w-full max-w-xs">
                          <source src={msg.attachment.data} type="audio/webm" />
                          <source src={msg.attachment.data} type="audio/mp4" />
                          Your browser does not support the audio element.
                        </audio>
                      </div>
                    ) : (
                      <div
                        className="flex items-center p-2 bg-black/10 rounded-lg cursor-pointer"
                        onClick={() => {
                          const link = document.createElement("a");
                          link.href = msg.attachment!.data;
                          link.download = msg.attachment!.name;
                          link.click();
                        }}
                      >
                        <Paperclip className="h-4 w-4 text-gray-500 mr-2" />
                        <span className="text-xs text-gray-700 truncate">
                          {msg.attachment.name}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {msg.text && <p className="text-sm">{msg.text}</p>}
                <p
                  className={`text-xs mt-1 ${
                    msg.isSelf ? "text-rose-100" : "text-gray-500"
                  }`}
                >
                  {msg.time}
                </p>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default MessageComponent;