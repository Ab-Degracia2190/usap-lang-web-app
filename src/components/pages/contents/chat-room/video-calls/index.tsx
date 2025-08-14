import React, { useEffect, useRef, useState } from "react";
import { CallManager } from "@/utilities/video-calls";
import Draggable from "react-draggable";
import { Maximize2, Minimize2 } from "lucide-react";

interface VideoCallsProps {
  socket: any;
  username: string;
  onlineUsers: string[];
  callStatus: "idle" | "calling" | "in-call" | "incoming";
  callId?: string;
}

const VideoCalls: React.FC<VideoCallsProps> = ({
  socket,
  username,
  onlineUsers,
  callStatus,
  callId,
}) => {
  const [callManager] = useState(() => new CallManager(socket));
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideosRef = useRef<{ [key: string]: HTMLVideoElement | null }>({});
  const modalRef = useRef<HTMLDivElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const initializeStream = async () => {
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100,
          channelCount: 1,
        },
      });

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch((err) => {
          console.error("Error playing local video:", err);
          setError("Failed to play local video stream");
        });
      }
      callManager.addStreamToPeers(stream);
      setError(null);
      return stream;
    } catch (err: any) {
      console.error("Error initializing video stream:", err);
      let errorMessage = "Failed to access camera/microphone";
      if (err instanceof Error) {
        if (err.name === "NotAllowedError") {
          errorMessage = "Camera/microphone permission denied";
        } else if (err.name === "NotFoundError") {
          errorMessage = "No camera/microphone found";
        } else if (err.name === "NotReadableError") {
          errorMessage = "Camera/microphone is being used by another application";
        } else {
          errorMessage = `Stream error: ${err.message}`;
        }
      }
      setError(errorMessage);
      return null;
    }
  };

  const startCall = async () => {
    const stream = await initializeStream();
    if (!stream) {
      socket.emit("end-video-call", { serverPin: socket.serverPin, username });
      setError("Failed to initialize stream for video call");
      return;
    }
    const newCallId = callId || `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    callManager.setActiveCallId(newCallId);
    setIsCallActive(true);
    socket.emit("initiate-call", {
      callId: newCallId,
      from: username,
      targetUsers: onlineUsers.filter((user) => user !== username),
      serverPin: socket.serverPin,
      callType: "video",
    });
    onlineUsers
      .filter((user) => user !== username)
      .forEach((user) => {
        callManager.createOffer(user, "video");
      });
  };

  useEffect(() => {
    callManager.setOnRemoteStreamCallback((userId, stream) => {
      console.log(`Received remote stream for user: ${userId}`);
      if (remoteVideosRef.current[userId]) {
        remoteVideosRef.current[userId]!.srcObject = stream;
        remoteVideosRef.current[userId]!.play().catch((err) => {
          console.error(`Error playing remote video for ${userId}:`, err);
          setError(`Failed to play video for ${userId}`);
        });
      } else {
        console.warn(`No video element found for user: ${userId}`);
        setError(`No video element for ${userId}`);
      }
    });

    socket.on("video-call-started", (data: { participants: string[], initiator: string, callId: string }) => {
      console.log("Video call started, participants:", data.participants);
      if (data.participants.includes(username)) {
        callManager.setActiveCallId(data.callId);
        startCall();
      }
    });

    socket.on("call-accepted", (data: { by: string; callId: string; participants?: string[] }) => {
      console.log(`Call accepted by ${data.by}`);
      if (data.participants?.includes(username)) {
        callManager.setActiveCallId(data.callId);
        startCall();
      }
    });

    socket.on("video-call-ended", () => {
      console.log("Video call ended");
      setIsCallActive(false);
      setIsMinimized(false);
      setError(null);
      callManager.cleanup();
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      Object.keys(remoteVideosRef.current).forEach((userId) => {
        if (remoteVideosRef.current[userId]) {
          remoteVideosRef.current[userId]!.srcObject = null;
        }
      });
    });

    socket.on("call-offer", async (data: { offer: RTCSessionDescriptionInit; fromUserId: string; callId: string }) => {
      console.log(`Received call offer from ${data.fromUserId}`);
      if (!localStreamRef.current) {
        await initializeStream();
      }
      if (localStreamRef.current) {
        try {
          await callManager.handleRemoteOffer(data.offer, data.fromUserId, data.callId, localStreamRef.current);
          setError(null);
        } catch (err: any) {
          console.error("Error handling remote offer:", err);
          setError(`Failed to handle incoming connection: ${err.message}`);
        }
      } else {
        setError("No local stream available for incoming connection");
      }
    });

    socket.on("call-answer", async (data: { answer: RTCSessionDescriptionInit; fromUserId: string }) => {
      console.log(`Received call answer from ${data.fromUserId}`);
      try {
        await callManager.handleRemoteAnswer(data.answer, data.fromUserId);
        setError(null);
      } catch (err: any) {
        console.error("Error handling remote answer:", err);
        setError(`Failed to handle answer: ${err.message}`);
      }
    });

    socket.on("ice-candidate", async (data: { candidate: RTCIceCandidateInit; fromUserId: string }) => {
      console.log(`Received ICE candidate from ${data.fromUserId}`);
      try {
        await callManager.handleIceCandidate(data.candidate, data.fromUserId);
        setError(null);
      } catch (err: any) {
        console.error("Error handling ICE candidate:", err);
        setError(`Failed to handle ICE candidate: ${err.message}`);
      }
    });

    if (callStatus === "in-call" && callId) {
      callManager.setActiveCallId(callId);
      startCall();
    }

    return () => {
      console.log("Cleaning up VideoCalls component");
      callManager.cleanup();
      socket.off("video-call-started");
      socket.off("call-accepted");
      socket.off("video-call-ended");
      socket.off("call-offer");
      socket.off("call-answer");
      socket.off("ice-candidate");
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
    };
  }, [socket, username, callManager, callStatus, callId, onlineUsers]);

  if (!isCallActive) return null;

  return (
    <Draggable handle=".drag-handle" nodeRef={modalRef}>
      <div
        ref={modalRef}
        className={`fixed ${
          isMinimized ? "w-64 h-12" : "w-[600px]"
        } bg-white/20 backdrop-blur-lg border border-white/30 rounded-2xl p-4 shadow-lg z-50 transition-all duration-300`}
        style={{
          bottom: "1rem",
          right: "1rem",
        }}
      >
        <div className="drag-handle cursor-move">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">Video Call</h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1 hover:bg-white/10 rounded-full transition-colors"
              >
                {isMinimized ? (
                  <Maximize2 className="h-5 w-5 text-white" />
                ) : (
                  <Minimize2 className="h-5 w-5 text-white" />
                )}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/20 text-red-400 p-2 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        {!isMinimized && (
          <div className="grid grid-cols-2 gap-4">
            <div className="relative w-full h-36 bg-black/50 rounded-lg overflow-hidden">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                className="w-full h-full object-cover"
                onError={(e) => {
                  console.error("Local video error:", e);
                  setError("Failed to load local video stream");
                }}
              />
              <span className="absolute bottom-2 left-2 text-white text-xs bg-black/50 px-2 py-1 rounded">
                You
              </span>
            </div>
            {onlineUsers
              .filter((user) => user !== username)
              .map((user) => (
                <div
                  key={user}
                  className="relative w-full h-36 bg-black/50 rounded-lg overflow-hidden"
                >
                  <video
                    ref={(el) => {
                      remoteVideosRef.current[user] = el;
                    }}
                    autoPlay
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      console.error(`Remote video error for ${user}:`, e);
                      setError(`Failed to load video for ${user}`);
                    }}
                  />
                  <span className="absolute bottom-2 left-2 text-white text-xs bg-black/50 px-2 py-1 rounded">
                    {user}
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
    </Draggable>
  );
};

export default VideoCalls;