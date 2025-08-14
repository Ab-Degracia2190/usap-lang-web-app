import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import { Send, Paperclip, Smile, Image } from "lucide-react";
import Message from "@/components/pages/contents/chat-room/messages";
import VoiceRecords from "@/components/pages/contents/chat-room/voice-records";
import VoiceCalls from "@/components/pages/contents/chat-room/voice-calls";
import VideoCalls from "@/components/pages/contents/chat-room/video-calls";
import Sidebar from "@/components/pages/contents/chat-room/panel/layouts/Sidebar";
import ChatHeader from "@/components/pages/contents/chat-room/panel/layouts/ChatHeader";
import CallModal from "@/components/pages/contents/chat-room/panel/layouts/CallModal";
import IncomingCallModal from "@/components/pages/contents/chat-room/panel/layouts/IncomingCallModal";
import CallStatusBar from "@/components/pages/contents/chat-room/panel/layouts/CallStatusBar";

interface LocationState {
  username: string;
  serverPin: string;
  socketUrl: string;
}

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

interface IncomingCall {
  from: string;
  callId: string;
  callType: "voice" | "video";
}

const Panel: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState;

  if (!state?.username || !state?.serverPin || !state?.socketUrl) {
    navigate("/");
    return null;
  }

  const { username, serverPin, socketUrl } = state;

  const [socket, setSocket] = useState<Socket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [newMessage, setNewMessage] = useState<string>("");
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [showCallModal, setShowCallModal] = useState<{ show: boolean; type: "voice" | "video" | null }>({ show: false, type: null });
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [callStatus, setCallStatus] = useState<"idle" | "calling" | "in-call" | "incoming">("idle");
  const [callParticipants, setCallParticipants] = useState<string[]>([]);
  const [callType, setCallType] = useState<"voice" | "video" | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const hasJoinedRef = useRef<boolean>(false);

  useEffect(() => {
    const storedMessages = localStorage.getItem(`messages_${serverPin}`);
    if (storedMessages) {
      try {
        const parsedMessages = JSON.parse(storedMessages);
        setMessages(parsedMessages);
      } catch (error) {
        console.error("Error parsing stored messages:", error);
      }
    }

    const newSocket = io(socketUrl, {
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Connected to socket server");
      setIsConnected(true);

      if (!hasJoinedRef.current) {
        hasJoinedRef.current = true;
        newSocket.emit(
          "join",
          { username, serverPin, isCreating: false },
          (response: { success: boolean; message: string }) => {
            if (!response.success) {
              console.error("Failed to join server:", response.message);
              hasJoinedRef.current = false;
              navigate("/");
            }
          }
        );
        newSocket.emit("get-users", { serverPin });
      }
    });

    newSocket.on("disconnect", () => {
      console.log("Disconnected from socket server");
      setIsConnected(false);
      hasJoinedRef.current = false;
    });

    newSocket.on("message", (message: any) => {
      const formattedMessage: Message = {
        id: message.id || Date.now(),
        text: message.text,
        sender: message.sender,
        isSelf: message.sender === username,
        time:
          message.time ||
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        attachment: message.attachment,
      };

      setMessages((prev) => {
        const updated = [...prev, formattedMessage];
        localStorage.setItem(`messages_${serverPin}`, JSON.stringify(updated));
        return updated;
      });
    });

    newSocket.on("users", (data: { serverPin: string; users: string[] }) => {
      if (data.serverPin === serverPin) {
        setOnlineUsers(data.users);
        localStorage.setItem(`users_${serverPin}`, JSON.stringify(data.users));
      }
    });

    newSocket.on(
      "incoming-call",
      (data: { from: string; callId: string; callType: "voice" | "video" }) => {
        console.log(`Incoming ${data.callType} call from:`, data.from);
        setIncomingCall(data);
        setCallType(data.callType);
        setCallStatus("incoming");
        addSystemMessage(`📹 Incoming ${data.callType} call from ${data.from}`);
      }
    );

    newSocket.on(
      "voice-call-started",
      (data: { participants?: string[]; initiator: string; callId: string }) => {
        console.log("Voice call started by:", data.initiator);
        setCallStatus("in-call");
        const participants = data.participants ?? [];
        setCallParticipants(participants);
        setCallType("voice");
        setIncomingCall(null);
        addSystemMessage(
          `📞 Voice call started with ${participants
            .filter((p) => p !== username)
            .join(", ") || "Unknown"}`
        );
      }
    );

    newSocket.on(
      "call-accepted",
      (data: { by: string; callId: string; participants?: string[] }) => {
        console.log(`Call accepted by ${data.by}`);
        setCallStatus("in-call");
        const participants = data.participants ?? [];
        setCallParticipants(participants);
        setIncomingCall(null);
        addSystemMessage(`📞 Call accepted by ${data.by}`);
      }
    );

    newSocket.on("voice-call-ended", (data: { username: string }) => {
      console.log("Voice call ended by:", data.username);
      setCallStatus("idle");
      setCallParticipants([]);
      setCallType(null);
      addSystemMessage(`📞 Voice call ended by ${data.username}`);
    });

    newSocket.on(
      "video-call-started",
      (data: { participants: string[]; initiator: string; callId: string }) => {
        console.log("Video call started by:", data.initiator);
        setCallStatus("in-call");
        setCallParticipants(data.participants);
        setCallType("video");
        setIncomingCall(null);
        addSystemMessage(
          `📹 Video call started with ${data.participants
            .filter((p) => p !== username)
            .join(", ")}`
        );
      }
    );

    newSocket.on("video-call-ended", (data: { username: string }) => {
      console.log("Video call ended by:", data.username);
      setCallStatus("idle");
      setCallParticipants([]);
      setCallType(null);
      addSystemMessage(`📹 Video call ended by ${data.username}`);
    });

    newSocket.on("call-declined", (data: { by: string; callId: string }) => {
      console.log(`Call declined by ${data.by}`);
      setCallStatus("idle");
      setCallType(null);
      setCallParticipants([]);
      addSystemMessage(`📞 Call declined by ${data.by}`);
    });

    newSocket.on("call-cancelled", (data: { from: string; callId: string }) => {
      console.log(`Call cancelled by ${data.from}`);
      setCallStatus("idle");
      setCallType(null);
      setCallParticipants([]);
      setIncomingCall(null);
      addSystemMessage(`📞 Call cancelled by ${data.from}`);
    });

    return () => {
      newSocket.close();
    };
  }, [username, serverPin, socketUrl, navigate]);

  useEffect(() => {
    const storedUsers = localStorage.getItem(`users_${serverPin}`);
    if (storedUsers) {
      try {
        const parsedUsers = JSON.parse(storedUsers);
        setOnlineUsers(parsedUsers);
      } catch (error) {
        console.error("Error parsing stored users:", error);
      }
    }
  }, [serverPin]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket || !isConnected) return;

    const messageData = {
      text: newMessage.trim(),
      sender: username,
      serverPin,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const localMessage: Message = {
      id: Date.now(),
      text: messageData.text,
      sender: messageData.sender,
      isSelf: true,
      time: messageData.time,
    };

    setMessages((prev) => {
      const updated = [...prev, localMessage];
      localStorage.setItem(`messages_${serverPin}`, JSON.stringify(updated));
      return updated;
    });

    socket.emit("message", messageData);
    setNewMessage("");
  };

  const sendAttachmentMessage = (
    attachment: Message["attachment"],
    text: string = ""
  ) => {
    if (!socket || !isConnected) return;

    const messageData = {
      text,
      sender: username,
      serverPin,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      attachment,
    };

    const localMessage: Message = {
      id: Date.now(),
      text: messageData.text,
      sender: messageData.sender,
      isSelf: true,
      time: messageData.time,
      attachment: messageData.attachment,
    };

    setMessages((prev) => {
      const updated = [...prev, localMessage];
      localStorage.setItem(`messages_${serverPin}`, JSON.stringify(updated));
      return updated;
    });

    socket.emit("message", messageData);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const attachment = {
        type: "file" as const,
        name: file.name,
        data: e.target?.result as string,
      };
      sendAttachmentMessage(attachment, `📎 ${file.name}`);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const attachment = {
        type: "image" as const,
        name: file.name,
        data: e.target?.result as string,
      };
      sendAttachmentMessage(attachment, "🖼️ Image");
    };
    reader.readAsDataURL(file);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleVoiceRecordComplete = (attachment: {
    type: "voice";
    name: string;
    data: string;
    duration: number;
  }) => {
    sendAttachmentMessage(attachment, "🎤 Voice message");
  };

  const handleCall = async (callType: "voice" | "video") => {
    if (!socket || !isConnected || onlineUsers.length <= 1) {
      addSystemMessage(`📞 Cannot start ${callType} call: Not enough users or not connected.`);
      return;
    }

    try {
      // Request permissions first
      if (callType === "video") {
        await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } else {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      setShowCallModal({ show: true, type: callType });
    } catch (error) {
      console.error(`Failed to get ${callType} permissions:`, error);
      let errorMessage = `Failed to access ${callType === "video" ? "camera/microphone" : "microphone"}`;
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      addSystemMessage(`📹 ${errorMessage}`);
    }
  };

  const startCall = (callType: "voice" | "video") => {
    if (socket && isConnected) {
      const callId = `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const targetUsers = onlineUsers.filter((user) => user !== username);

      setCallStatus("calling");
      setCallType(callType);
      addSystemMessage(`📹 Initiating ${callType} call to ${targetUsers.join(", ")}`);

      socket.emit("initiate-call", {
        callId,
        from: username,
        targetUsers,
        serverPin,
        callType,
      });

      setShowCallModal({ show: false, type: null });
    }
  };

  const cancelCall = () => {
    if (socket && isConnected) {
      socket.emit("cancel-call", {
        callId: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        from: username,
        serverPin,
        targetUsers: onlineUsers.filter((user) => user !== username),
      });
    }
    setShowCallModal({ show: false, type: null });
  };

  const acceptIncomingCall = async () => {
    if (incomingCall && socket && incomingCall.from) {
      try {
        // Request permissions before accepting
        if (incomingCall.callType === "video") {
          await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } else {
          await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        socket.emit("accept-call", {
          callId: incomingCall.callId,
          from: incomingCall.from,
          serverPin,
          username,
        });

        setIncomingCall(null);
        setCallStatus("in-call");
        setCallType(incomingCall.callType);
        setCallParticipants([username, incomingCall.from]);
        addSystemMessage(`📞 Call accepted`);
      } catch (error) {
        console.error(`Failed to get permissions for accepting ${incomingCall.callType} call:`, error);
        let errorMessage = `Failed to access ${incomingCall.callType === "video" ? "camera/microphone" : "microphone"}`;
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        addSystemMessage(`📹 ${errorMessage}`);
        declineIncomingCall();
      }
    } else {
      console.error("Cannot accept call: Invalid incoming call data");
      setIncomingCall(null);
      setCallStatus("idle");
      setCallType(null);
      setCallParticipants([]);
      addSystemMessage(`📞 Failed to accept call: Invalid data`);
    }
  };

  const declineIncomingCall = () => {
    if (incomingCall && socket) {
      socket.emit("decline-call", {
        callId: incomingCall.callId,
        from: incomingCall.from,
        serverPin,
        username,
      });

      setIncomingCall(null);
      setCallStatus("idle");
      setCallType(null);
      setCallParticipants([]);
      addSystemMessage(`📞 Call declined`);
    }
  };

  const handleLeaveServer = () => {
    if (socket) {
      socket.disconnect();
    }
    localStorage.removeItem(`messages_${serverPin}`);
    localStorage.removeItem(`users_${serverPin}`);
    navigate("/");
  };

  const addSystemMessage = (text: string) => {
    const systemMessage: Message = {
      id: Date.now(),
      text,
      sender: "System",
      isSelf: false,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      attachment: undefined,
    };

    setMessages((prev) => {
      const updated = [...prev, systemMessage];
      localStorage.setItem(`messages_${serverPin}`, JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-rose-400 via-orange-300 to-amber-200"></div>

      <div className="relative z-10 w-full h-full">
        <div className="backdrop-blur-lg bg-white/20 border border-white/30 rounded-3xl shadow-2xl h-full flex flex-col md:flex-row overflow-hidden">
          <Sidebar
            serverPin={serverPin}
            onlineUsers={onlineUsers}
            username={username}
            isConnected={isConnected}
            onLeaveServer={handleLeaveServer}
          />

          <div className="flex-1 flex flex-col">
            <ChatHeader
              isConnected={isConnected}
              onlineUsers={onlineUsers}
              onVoiceCall={() => handleCall("voice")}
              onVideoCall={() => handleCall("video")}
            />

            <CallStatusBar
              callStatus={callStatus}
              callType={callType}
              callParticipants={callParticipants}
              username={username}
              onEndCall={() => {
                if (socket && callStatus === "in-call") {
                  socket.emit(`end-${callType}-call`, {
                    serverPin,
                    username,
                  });
                }
              }}
            />

            <Message messages={messages} username={username} />

            <div className="p-4 bg-white/5 border-t border-white/20">
              <form
                onSubmit={sendMessage}
                className="flex items-center space-x-3"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                  accept="*/*"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-shrink-0 p-2 hover:bg-white/10 rounded-full transition-colors"
                  disabled={!isConnected}
                >
                  <Paperclip className="h-5 w-5 text-white" />
                </button>

                <input
                  type="file"
                  ref={imageInputRef}
                  onChange={handleImageUpload}
                  className="hidden"
                  accept="image/*"
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex-shrink-0 p-2 hover:bg-white/10 rounded-full transition-colors"
                  disabled={!isConnected}
                >
                  <Image className="h-5 w-5 text-white" />
                </button>

                <div className="flex-grow">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={
                      isConnected ? "Type a message..." : "Connecting..."
                    }
                    className="w-full bg-white/10 border border-white/20 text-white placeholder-white/60 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-400"
                    disabled={!isConnected}
                  />
                </div>

                <VoiceRecords
                  isConnected={isConnected}
                  onVoiceRecordComplete={handleVoiceRecordComplete}
                />

                <button
                  type="button"
                  className="flex-shrink-0 p-2 hover:bg-white/10 rounded-full transition-colors"
                  disabled={!isConnected}
                >
                  <Smile className="h-5 w-5 text-white" />
                </button>

                <button
                  type="submit"
                  className="flex-shrink-0 p-2 bg-rose-500 hover:bg-rose-600 rounded-full transition-colors disabled:opacity-50"
                  disabled={!isConnected || !newMessage.trim()}
                >
                  <Send className="h-5 w-5 text-white" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <CallModal
        show={showCallModal.show}
        callType={showCallModal.type}
        onlineUsers={onlineUsers}
        username={username}
        onCancel={cancelCall}
        onStartCall={startCall}
      />

      <IncomingCallModal
        incomingCall={incomingCall}
        onAccept={acceptIncomingCall}
        onDecline={declineIncomingCall}
      />

      {socket && (
        <>
          <VoiceCalls
            socket={socket}
            username={username}
            serverPin={serverPin}
            isConnected={isConnected}
            onlineUsers={onlineUsers}
            onCallStatusChange={setCallStatus}
          />
          <VideoCalls
            socket={socket}
            username={username}
            onlineUsers={onlineUsers}
            callStatus={callStatus}
            callId={incomingCall?.callId}
          />
        </>
      )}
    </div>
  );
};

export default Panel;