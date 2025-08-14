import React, { useState, useEffect, useRef } from "react";
import { Socket } from "socket.io-client";
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { AudioProcessor } from "@/utilities/voice-calls";

interface VoiceCallsProps {
  socket: Socket | null;
  username: string;
  serverPin: string;
  isConnected: boolean;
  onlineUsers: string[];
  onCallStatusChange?: (
    status: "idle" | "calling" | "in-call" | "incoming",
    participants?: string[]
  ) => void;
}

interface IncomingCall {
  from: string;
  callId: string;
  callType: "voice" | "video";
}

interface ActiveCall {
  callId: string;
  participants: string[];
  isInitiator: boolean;
}

interface PeerConnection {
  userId: string;
  connection: RTCPeerConnection;
  audioProcessor: AudioProcessor;
  audioLevel: number;
}

const VoiceCalls: React.FC<VoiceCallsProps> = ({
  socket,
  username,
  serverPin,
  isConnected,
  onlineUsers,
  onCallStatusChange,
}) => {
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [peerConnections, setPeerConnections] = useState<
    Map<string, PeerConnection>
  >(new Map());
  const [localAudioLevel, setLocalAudioLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<string[]>([]);
  const [userInteracted, setUserInteracted] = useState(false);
  const [isStreamInitialized, setIsStreamInitialized] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioProcessorRef = useRef<AudioProcessor>(new AudioProcessor());
  const callTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Helper to log debug info
  const addDebugInfo = (message: string) => {
    console.log(`[DEBUG] ${message}`);
    setDebugInfo((prev) => [...prev, message].slice(-10));
  };

  // WebRTC configuration
  const rtcConfig: RTCConfiguration = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun3.l.google.com:19302" },
      { urls: "stun:stun4.l.google.com:19302" },

      { urls: "stun:stun.stunprotocol.org:3478" },
      { urls: "stun:stun.sipgate.net:3478" },
      { urls: "stun:stun.ideasip.com:3478" },
      { urls: "stun:stun.ekiga.net" },
      { urls: "stun:stun.voipstunt.com" }
    ]
  };

  // Helper function to update call status
  const updateCallStatus = (
    status: "idle" | "calling" | "in-call" | "incoming",
    participants?: string[]
  ) => {
    if (onCallStatusChange) {
      onCallStatusChange(status, participants);
    }
  };

  const getUserMedia = async (): Promise<MediaStream | null> => {
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        setIsStreamInitialized(false);
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100,
          channelCount: 1,
        },
        video: false,
      });

      if (!stream) {
        setMicError("No microphone stream available.");
        addDebugInfo("No microphone stream available");
        return null;
      }

      localStreamRef.current = stream;
      setIsStreamInitialized(true);
      addDebugInfo("User media obtained successfully");

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        setMicError("No audio tracks found in the media stream.");
        addDebugInfo("No audio tracks found");
        setIsStreamInitialized(false);
        return null;
      }

      audioTracks.forEach((track, index) => {
        track.enabled = true;
        addDebugInfo(
          `Audio track ${index}: label=${track.label}, enabled=${track.enabled}, readyState=${track.readyState}, id=${track.id}, muted=${track.muted}`
        );

        track.onended = () => {
          addDebugInfo(`Audio track ${index} ended: ${track.label}`);
          setMicError("Audio track ended unexpectedly");
          setIsStreamInitialized(false);
        };

        track.onmute = () => {
          addDebugInfo(`Audio track ${index} muted: ${track.label}`);
        };

        track.onunmute = () => {
          addDebugInfo(`Audio track ${index} unmuted: ${track.label}`);
        };
      });

      setMicError(null);
      return stream;
    } catch (error: any) {
      console.error("Error accessing microphone:", error);
      let errorMessage = "Failed to access microphone";
      if (error instanceof Error) {
        if (error.name === "NotAllowedError") {
          errorMessage = "Microphone permission denied.";
        } else if (error.name === "NotFoundError") {
          errorMessage = "No microphone found.";
        } else if (error.name === "NotReadableError") {
          errorMessage = "Microphone is being used by another application.";
        } else {
          errorMessage = `Microphone error: ${error.message}`;
        }
      }
      setMicError(errorMessage);
      addDebugInfo(`Microphone error: ${errorMessage}`);
      setIsStreamInitialized(false);
      return null;
    }
  };

  const initializeAudioProcessor = async () => {
    if (
      userInteracted &&
      localStreamRef.current &&
      !audioProcessorRef.current.isInitialized() &&
      isStreamInitialized
    ) {
      const initialized = await audioProcessorRef.current.initializeAudioContext(
        localStreamRef.current
      );
      if (initialized) {
        addDebugInfo("Audio processor initialized successfully");
      } else {
        addDebugInfo("Failed to initialize audio processor");
        setMicError("Failed to initialize audio processor");
      }
    } else {
      if (!userInteracted) {
        addDebugInfo("Waiting for user interaction to initialize audio processor");
      } else if (!localStreamRef.current || !isStreamInitialized) {
        addDebugInfo("No valid local stream available for audio processor initialization");
      }
    }
  };

  const createPeerConnection = (targetUserId: string): RTCPeerConnection => {
    const pc = new RTCPeerConnection(rtcConfig);
    const audioProcessor = new AudioProcessor();

    pc.onicecandidate = (event) => {
      if (event.candidate && socket && activeCall) {
        addDebugInfo(`Sending ICE candidate to ${targetUserId}`);
        socket.emit("ice-candidate", {
          candidate: event.candidate.toJSON(),
          targetUserId: targetUserId,
          callId: activeCall.callId,
        });
      }
    };

    pc.onicegatheringstatechange = () => {
      addDebugInfo(`ICE gathering state for ${targetUserId}: ${pc.iceGatheringState}`);
    };

    pc.ontrack = (event) => {
      addDebugInfo(`Received remote track from ${targetUserId}`);
      const [remoteStream] = event.streams;

      const audioTracks = remoteStream.getAudioTracks();
      audioTracks.forEach((track, index) => {
        track.enabled = true;
        addDebugInfo(
          `Remote audio track ${index}: label=${track.label}, enabled=${track.enabled}, readyState=${track.readyState}, id=${track.id}`
        );
      });

      let audioElement = remoteAudiosRef.current.get(targetUserId);
      if (!audioElement) {
        audioElement = document.createElement("audio");
        audioElement.autoplay = true;
        audioElement.controls = false;
        (audioElement as any).playsInline = true;
        audioElement.volume = 1.0;
        document.body.appendChild(audioElement);
        remoteAudiosRef.current.set(targetUserId, audioElement);
        addDebugInfo(`Created audio element for ${targetUserId}`);
      }

      audioElement.srcObject = remoteStream;
      if (userInteracted) {
        audioProcessor.initializeAudioContext(remoteStream);
      }

      const playAudio = (audioElement: HTMLAudioElement) => {
        if (!userInteracted) {
          addDebugInfo("Waiting for user interaction to play audio");
          return;
        }

        if (pc.connectionState === "connected") {
          audioElement.muted = isSpeakerMuted;
          audioElement
            .play()
            .then(() => {
              addDebugInfo(`Playing audio for ${targetUserId}`);
            })
            .catch((e) => {
              addDebugInfo(`Error playing audio: ${e.message}`);
              setMicError("Failed to play remote audio.");
            });
        } else {
          addDebugInfo(`Waiting for stable connection to play audio`);
          setTimeout(() => playAudio(audioElement), 500);
        }
      };

      playAudio(audioElement);
    };

    pc.onconnectionstatechange = () => {
      addDebugInfo(`Connection state with ${targetUserId}: ${pc.connectionState}`);
      if (pc.connectionState === "connected") {
        addDebugInfo(`Successfully connected to ${targetUserId}`);
        const audioElement = remoteAudiosRef.current.get(targetUserId);
        if (audioElement) {
          audioElement.muted = isSpeakerMuted;
          audioElement
            .play()
            .catch((e) => {
              addDebugInfo(`Error playing audio after connection: ${e.message}`);
              setMicError("Failed to play audio after connection.");
            });
        }
        setMicError(null);
      } else if (
        pc.connectionState === "disconnected" ||
        pc.connectionState === "failed"
      ) {
        addDebugInfo(`Connection to ${targetUserId} failed`);
        cleanupPeerConnection(targetUserId);
        setMicError(`Connection to ${targetUserId} failed.`);
      }
    };

    pc.oniceconnectionstatechange = () => {
      addDebugInfo(`ICE connection state with ${targetUserId}: ${pc.iceConnectionState}`);
      if (
        pc.iceConnectionState === "failed" ||
        pc.iceConnectionState === "disconnected"
      ) {
        addDebugInfo(`ICE connection failed for ${targetUserId}`);
        setMicError("ICE connection failed. Try adding a TURN server.");
      }
    };

    return pc;
  };

  const cleanupPeerConnection = (targetUserId: string) => {
    const peerConnection = peerConnections.get(targetUserId);
    if (peerConnection) {
      peerConnection.connection.close();
      peerConnection.audioProcessor.cleanup();
      peerConnections.delete(targetUserId);
      setPeerConnections(new Map(peerConnections));
      addDebugInfo(`Cleaned up peer connection for ${targetUserId}`);
    }

    const audioElement = remoteAudiosRef.current.get(targetUserId);
    if (audioElement) {
      audioElement.srcObject = null;
      audioElement.remove();
      remoteAudiosRef.current.delete(targetUserId);
      addDebugInfo(`Removed audio element for ${targetUserId}`);
    }
  };

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleIncomingCall = (data: {
      from: string;
      callId: string;
      callType: "voice" | "video";
    }) => {
      if (data.callType === "voice") {
        addDebugInfo(`Incoming voice call from ${data.from}, callId: ${data.callId}`);
        setIncomingCall(data);
        updateCallStatus("incoming");
        callTimeoutRef.current = setTimeout(() => {
          declineCall();
        }, 30000);
      }
    };

    const handleCallAccepted = (data: {
      by: string;
      callId: string;
      participants: string[];
    }) => {
      addDebugInfo(`Call accepted by ${data.by}`);
      if (activeCall?.callId === data.callId && activeCall.isInitiator) {
        setActiveCall((prev) =>
          prev ? { ...prev, participants: data.participants } : null
        );
        updateCallStatus("in-call", data.participants);
        if (localStreamRef.current && isStreamInitialized) {
          initiateWebRTCConnection(data.by);
        } else {
          addDebugInfo("Cannot initiate WebRTC: Stream not ready");
          setMicError("Stream not ready for connection");
        }
      }
    };

    const handleCallDeclined = (data: { by: string; callId: string }) => {
      addDebugInfo(`Call declined by ${data.by}`);
      updateCallStatus("idle");
    };

    const handleCallCancelled = (data: { from: string; callId: string }) => {
      addDebugInfo(`Call cancelled by ${data.from}`);
      setIncomingCall(null);
      updateCallStatus("idle");
      if (callTimeoutRef.current) {
        clearTimeout(callTimeoutRef.current);
      }
    };

    const handleVoiceCallStarted = async (data: {
      participants: string[];
      callId?: string;
    }) => {
      addDebugInfo(`Voice call started with participants: ${data.participants.join(", ")}`);
      setActiveCall((prev) =>
        prev
          ? { ...prev, participants: data.participants }
          : {
              callId: data.callId || `call_${Date.now()}`,
              participants: data.participants,
              isInitiator: false,
            }
      );
      setIsCallActive(true);
      updateCallStatus("in-call", data.participants);
      if (!localStreamRef.current || !isStreamInitialized) {
        await getUserMedia();
      }
    };

    const handleVoiceCallEnded = (data: { username: string }) => {
      addDebugInfo(`Voice call ended by ${data.username}`);
      updateCallStatus("idle");
      if (data.username === username || activeCall) {
        endCall();
      }
    };

    const handleCallOffer = async (data: {
      offer: RTCSessionDescriptionInit;
      fromUserId: string;
      callId: string;
    }) => {
      addDebugInfo(`Received call offer from ${data.fromUserId}`);
      if (!localStreamRef.current || !isStreamInitialized) {
        await getUserMedia();
      }
      if (localStreamRef.current && isStreamInitialized) {
        await handleRemoteOffer(data.offer, data.fromUserId, data.callId);
      } else {
        addDebugInfo("Cannot handle offer: No valid stream");
        setMicError("No valid stream for incoming connection");
      }
    };

    const handleCallAnswer = async (data: {
      answer: RTCSessionDescriptionInit;
      fromUserId: string;
      callId: string;
    }) => {
      addDebugInfo(`Received call answer from ${data.fromUserId}`);
      await handleRemoteAnswer(data.answer, data.fromUserId);
    };

    const handleIceCandidate = async (data: {
      candidate: RTCIceCandidateInit;
      fromUserId: string;
      callId: string;
    }) => {
      addDebugInfo(`Received ICE candidate from ${data.fromUserId}`);
      await handleRemoteIceCandidate(data.candidate, data.fromUserId);
    };

    socket.on("incoming-call", handleIncomingCall);
    socket.on("call-accepted", handleCallAccepted);
    socket.on("call-declined", handleCallDeclined);
    socket.on("call-cancelled", handleCallCancelled);
    socket.on("voice-call-started", handleVoiceCallStarted);
    socket.on("voice-call-ended", handleVoiceCallEnded);
    socket.on("call-offer", handleCallOffer);
    socket.on("call-answer", handleCallAnswer);
    socket.on("ice-candidate", handleIceCandidate);

    return () => {
      socket.off("incoming-call", handleIncomingCall);
      socket.off("call-accepted", handleCallAccepted);
      socket.off("call-declined", handleCallDeclined);
      socket.off("call-cancelled", handleCallCancelled);
      socket.off("voice-call-started", handleVoiceCallStarted);
      socket.off("voice-call-ended", handleVoiceCallEnded);
      socket.off("call-offer", handleCallOffer);
      socket.off("call-answer", handleCallAnswer);
      socket.off("ice-candidate", handleIceCandidate);
    };
  }, [socket, username, activeCall, isStreamInitialized]);

  const startVoiceCall = async () => {
    if (!socket || !isConnected || onlineUsers.length <= 1) {
      addDebugInfo("Cannot start call: Invalid conditions");
      updateCallStatus("idle");
      return;
    }

    try {
      const stream = await getUserMedia();
      if (!stream) {
        updateCallStatus("idle");
        addDebugInfo("Failed to get user media");
        return;
      }

      const callId = `call_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`;
      const targetUsers = onlineUsers.filter((user) => user !== username);

      setActiveCall({
        callId,
        participants: [username],
        isInitiator: true,
      });

      setIsCallActive(true);
      updateCallStatus("calling");

      socket.emit("initiate-call", {
        callId,
        from: username,
        targetUsers,
        serverPin,
        callType: "voice",
      });

      addDebugInfo(`Started voice call with ID: ${callId}`);
      // Wait for stream initialization before initiating WebRTC
      if (isStreamInitialized) {
        targetUsers.forEach((user) => initiateWebRTCConnection(user));
      } else {
        addDebugInfo("Stream not initialized, waiting...");
        setTimeout(() => {
          if (isStreamInitialized) {
            targetUsers.forEach((user) => initiateWebRTCConnection(user));
          } else {
            setMicError("Stream initialization timed out");
            updateCallStatus("idle");
          }
        }, 1000);
      }
    } catch (error: any) {
      console.error("Failed to start voice call:", error);
      updateCallStatus("idle");
      setMicError("Failed to start voice call.");
      addDebugInfo(`Failed to start voice call: ${error.message}`);
    }
  };

  const acceptCall = async () => {
    if (!incomingCall || !socket) {
      addDebugInfo("Cannot accept call: No incoming call or socket");
      return;
    }

    try {
      const stream = await getUserMedia();
      if (!stream) {
        addDebugInfo("Failed to get user media stream");
        declineCall();
        return;
      }

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        addDebugInfo("No audio tracks in stream");
        setMicError("No audio tracks available");
        declineCall();
        return;
      }

      setActiveCall({
        callId: incomingCall.callId,
        participants: [username, incomingCall.from],
        isInitiator: false,
      });

      setIsCallActive(true);
      updateCallStatus("in-call", [username, incomingCall.from]);

      socket.emit("accept-call", {
        callId: incomingCall.callId,
        from: incomingCall.from,
        serverPin,
        username,
      });

      setIncomingCall(null);
      if (callTimeoutRef.current) {
        clearTimeout(callTimeoutRef.current);
      }

      addDebugInfo("Call accepted successfully, waiting for WebRTC offer...");
      if (isStreamInitialized) {
        initiateWebRTCConnection(incomingCall.from);
      } else {
        addDebugInfo("Stream not initialized, waiting...");
        setTimeout(() => {
          if (isStreamInitialized) {
            initiateWebRTCConnection(incomingCall.from);
          } else {
            setMicError("Stream initialization timed out");
            declineCall();
          }
        }, 1000);
      }
    } catch (error: any) {
      console.error("Failed to accept call:", error);
      updateCallStatus("idle");
      declineCall();
      setMicError("Failed to accept call.");
      addDebugInfo(`Failed to accept call: ${error.message}`);
    }
  };

  const declineCall = () => {
    if (!incomingCall || !socket) return;

    socket.emit("decline-call", {
      callId: incomingCall.callId,
      from: incomingCall.from,
      serverPin,
      username,
    });

    setIncomingCall(null);
    updateCallStatus("idle");
    if (callTimeoutRef.current) {
      clearTimeout(callTimeoutRef.current);
    }
    addDebugInfo("Call declined");
  };

  const endCall = () => {
    if (socket && activeCall) {
      socket.emit("end-voice-call", {
        callId: activeCall.callId,
        serverPin,
        username,
      });
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        track.stop();
        addDebugInfo(`Stopped track: ${track.label}`);
      });
      localStreamRef.current = null;
      setIsStreamInitialized(false);
    }

    peerConnections.forEach((_, targetUserId) => {
      cleanupPeerConnection(targetUserId);
    });
    setPeerConnections(new Map());

    audioProcessorRef.current.cleanup();

    setActiveCall(null);
    setIsCallActive(false);
    setIsMuted(false);
    setIsSpeakerMuted(false);
    setMicError(null);
    updateCallStatus("idle");
    addDebugInfo("Call ended");
  };

  const toggleMute = () => {
    if (!localStreamRef.current || !isStreamInitialized) {
      setMicError("No microphone stream available.");
      addDebugInfo("No microphone stream available for mute toggle");
      return;
    }

    const audioTracks = localStreamRef.current.getAudioTracks();
    if (audioTracks.length === 0) {
      setMicError("No audio tracks available.");
      addDebugInfo("No audio tracks available for mute toggle");
      return;
    }

    const newMuteState = !isMuted;
    audioTracks.forEach((track) => {
      track.enabled = !newMuteState;
      addDebugInfo(`Microphone ${!newMuteState ? "muted" : "enabled"}: ${track.label}`);
    });
    setIsMuted(newMuteState);
  };

  const toggleSpeaker = () => {
    const newMutedState = !isSpeakerMuted;
    remoteAudiosRef.current.forEach((audio, userId) => {
      audio.muted = newMutedState;
      addDebugInfo(`Speaker ${newMutedState ? "muted" : "unmuted"} for ${userId}`);
    });
    setIsSpeakerMuted(newMutedState);
  };

  const initiateWebRTCConnection = async (targetUserId: string) => {
    if (!localStreamRef.current || !isStreamInitialized || !socket || !activeCall) {
      addDebugInfo(`Cannot initiate WebRTC to ${targetUserId}: Invalid state`);
      setMicError("Cannot initiate connection: Invalid state.");
      return;
    }

    const tracks = localStreamRef.current.getAudioTracks();
    if (tracks.length === 0) {
      addDebugInfo("No audio tracks in local stream");
      setMicError("No audio tracks available.");
      return;
    }

    addDebugInfo(`Initiating WebRTC connection to ${targetUserId}`);
    const pc = createPeerConnection(targetUserId);

    tracks.forEach((track) => {
      if (track.readyState === "live" && localStreamRef.current) {
        addDebugInfo(
          `Adding track to peer connection: kind=${track.kind}, enabled=${track.enabled}, readyState=${track.readyState}`
        );
        pc.addTrack(track, localStreamRef.current);
      } else {
        addDebugInfo(`Skipping dead track: ${track.label}`);
      }
    });

    peerConnections.set(targetUserId, {
      userId: targetUserId,
      connection: pc,
      audioProcessor: new AudioProcessor(),
      audioLevel: 0,
    });
    setPeerConnections(new Map(peerConnections));

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });
      await pc.setLocalDescription(offer);

      await new Promise((resolve) => {
        if (pc.iceGatheringState === "complete") {
          resolve(null);
        } else {
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") {
              resolve(null);
            }
          };
        }
      });

      addDebugInfo(`Sending offer to ${targetUserId}`);
      socket.emit("call-offer", {
        offer,
        targetUserId,
        callId: activeCall.callId,
      });
    } catch (error: any) {
      console.error("Error creating offer:", error);
      cleanupPeerConnection(targetUserId);
      setMicError("Failed to create WebRTC offer.");
      addDebugInfo(`Error creating offer: ${error.message}`);
    }
  };

  const handleRemoteOffer = async (
    offer: RTCSessionDescriptionInit,
    fromUserId: string,
    callId: string
  ) => {
    if (!localStreamRef.current || !isStreamInitialized || !socket || !activeCall || activeCall.callId !== callId) {
      addDebugInfo(`Cannot handle remote offer from ${fromUserId}: Invalid state`);
      setMicError("Cannot handle incoming connection.");
      return;
    }

    const tracks = localStreamRef.current.getAudioTracks();
    if (tracks.length === 0) {
      addDebugInfo("No audio tracks available for offer handling");
      setMicError("No audio tracks available.");
      return;
    }

    addDebugInfo(`Handling remote offer from ${fromUserId}`);
    const pc = createPeerConnection(fromUserId);

    tracks.forEach((track, index) => {
      if (localStreamRef.current && track.readyState === "live") {
        pc.addTrack(track, localStreamRef.current);
        addDebugInfo(
          `Added track ${index + 1}/${tracks.length}: kind=${track.kind}, enabled=${track.enabled}, readyState=${track.readyState}, label=${track.label}`
        );
      }
    });

    peerConnections.set(fromUserId, {
      userId: fromUserId,
      connection: pc,
      audioProcessor: new AudioProcessor(),
      audioLevel: 0,
    });
    setPeerConnections(new Map(peerConnections));

    try {
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });
      await pc.setLocalDescription(answer);

      await new Promise((resolve) => {
        if (pc.iceGatheringState === "complete") {
          resolve(null);
        } else {
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") {
              resolve(null);
            }
          };
        }
      });

      addDebugInfo(`Sending answer to ${fromUserId}`);
      socket.emit("call-answer", {
        answer,
        targetUserId: fromUserId,
        callId,
      });
    } catch (error: any) {
      console.error("Error handling remote offer:", error);
      cleanupPeerConnection(fromUserId);
      setMicError("Failed to handle incoming connection.");
      addDebugInfo(`Error handling remote offer: ${error.message}`);
    }
  };

  const handleRemoteAnswer = async (
    answer: RTCSessionDescriptionInit,
    fromUserId: string
  ) => {
    const peerConnection = peerConnections.get(fromUserId);
    if (!peerConnection) {
      addDebugInfo(`No peer connection found for ${fromUserId}`);
      return;
    }

    try {
      await peerConnection.connection.setRemoteDescription(answer);
      addDebugInfo(`Successfully set remote description for ${fromUserId}`);
    } catch (error: any) {
      console.error("Error handling remote answer:", error);
      cleanupPeerConnection(fromUserId);
      setMicError("Failed to handle remote answer.");
      addDebugInfo(`Error handling remote answer: ${error.message}`);
    }
  };

  const handleRemoteIceCandidate = async (
    candidate: RTCIceCandidateInit,
    fromUserId: string
  ) => {
    const peerConnection = peerConnections.get(fromUserId);
    if (!peerConnection) {
      addDebugInfo(`No peer connection found for ${fromUserId}`);
      return;
    }

    try {
      await peerConnection.connection.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
      addDebugInfo(`Successfully added ICE candidate from ${fromUserId}`);
    } catch (error: any) {
      console.error("Error handling ICE candidate:", error);
      addDebugInfo(`Error handling ICE candidate: ${error.message}`);
    }
  };

  // Initialize audio processor when call becomes active and stream is available
  useEffect(() => {
    if (isCallActive && localStreamRef.current && isStreamInitialized) {
      initializeAudioProcessor();
    }
  }, [isCallActive, localStreamRef.current, userInteracted, isStreamInitialized]);

  // Monitor audio levels
  useEffect(() => {
    if (!isCallActive || !isStreamInitialized) return;

    const interval = setInterval(() => {
      if (audioProcessorRef.current.isInitialized()) {
        const currentLocalLevel = audioProcessorRef.current.getAudioLevel();
        setLocalAudioLevel(currentLocalLevel);
        addDebugInfo(`Local audio level: ${currentLocalLevel.toFixed(2)}`);

        const updatedConnections = new Map(peerConnections);
        updatedConnections.forEach((peerConnection, userId) => {
          const audioLevel = peerConnection.audioProcessor.getAudioLevel();
          peerConnection.audioLevel = audioLevel;
          addDebugInfo(`Remote audio level for ${userId}: ${audioLevel.toFixed(2)}`);
        });
        setPeerConnections(updatedConnections);
      } else if (localStreamRef.current && isStreamInitialized) {
        addDebugInfo("Audio processor not initialized, attempting to initialize...");
        initializeAudioProcessor();
      } else {
        addDebugInfo("Cannot initialize audio processor: No valid stream");
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isCallActive, peerConnections, isStreamInitialized]);

  useEffect(() => {
    return () => {
      if (isCallActive) {
        endCall();
      }
    };
  }, [isCallActive]);

  useEffect(() => {
    const handleInteraction = () => {
      setUserInteracted(true);
      if (isCallActive && localStreamRef.current && isStreamInitialized) {
        initializeAudioProcessor();
      }
    };

    window.addEventListener("click", handleInteraction);
    window.addEventListener("keydown", handleInteraction);

    return () => {
      window.removeEventListener("click", handleInteraction);
      window.removeEventListener("keydown", handleInteraction);
    };
  }, [isCallActive, isStreamInitialized]);

  return (
    <div className="voice-calls-container">
      <div className="fixed bottom-4 left-4 bg-gray-800/80 backdrop-blur-lg border border-gray-600/50 rounded-xl p-4 max-w-sm z-50">
        <h4 className="text-sm text-white font-semibold mb-2">Debug Info</h4>
        <ul className="text-xs text-white/80 space-y-1">
          {debugInfo.map((info, index) => (
            <li key={index}>{info}</li>
          ))}
        </ul>
      </div>

      {micError && (
        <div className="fixed top-4 left-4 bg-red-500/20 backdrop-blur-lg border border-red-500/30 rounded-xl p-4 max-w-sm z-50">
          <div className="flex items-center">
            <MicOff className="w-5 h-5 text-red-400 mr-2" />
            <span className="text-sm text-white">{micError}</span>
          </div>
        </div>
      )}

      {incomingCall && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white/20 backdrop-blur-lg border border-white/30 rounded-2xl p-6 max-w-sm w-full mx-4">
            <div className="text-center">
              <div className="w-16 h-16 bg-green-400/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Phone className="w-8 h-8 text-green-400 animate-pulse" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Incoming Voice Call
              </h3>
              <p className="text-white/70 mb-6">From: {incomingCall.from}</p>
              <div className="flex space-x-3">
                <button
                  onClick={declineCall}
                  className="flex-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-400/50 rounded-lg py-3 px-4 transition-colors"
                >
                  Decline
                </button>
                <button
                  onClick={acceptCall}
                  className="flex-1 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-400/50 rounded-lg py-3 px-4 transition-colors"
                >
                  Accept
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isCallActive && (
        <div className="fixed top-4 right-4 bg-white/20 backdrop-blur-lg border border-white/30 rounded-xl p-4 min-w-[280px] z-40">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse mr-2"></div>
              <span className="text-sm text-white font-medium">
                Voice Call Active
              </span>
            </div>
            <button
              onClick={endCall}
              className="w-8 h-8 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors"
            >
              <PhoneOff className="w-4 h-4 text-white" />
            </button>
          </div>

          <div className="space-y-2 mb-3">
            {activeCall?.participants.map((participant) => (
              <div
                key={participant}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-white/90">
                  {participant} {participant === username && "(You)"}
                </span>
                <div className="flex items-center">
                  {participant === username ? (
                    <div
                      className={`w-2 h-2 rounded-full ${
                        localAudioLevel > 0.1 ? "bg-green-400" : "bg-gray-400"
                      }`}
                    ></div>
                  ) : (
                    <div
                      className={`w-2 h-2 rounded-full ${
                        peerConnections.get(participant)?.audioLevel || 0 > 0.1
                          ? "bg-green-400"
                          : "bg-gray-400"
                      }`}
                    ></div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex space-x-2">
            <button
              onClick={toggleMute}
              className={`flex-1 p-2 rounded-lg transition-colors ${
                isMuted
                  ? "bg-red-500/20 text-red-400 border border-red-400/50"
                  : "bg-white/10 text-white border border-white/20"
              }`}
            >
              {isMuted ? (
                <MicOff className="w-4 h-4 mx-auto" />
              ) : (
                <Mic className="w-4 h-4 mx-auto" />
              )}
            </button>
            <button
              onClick={toggleSpeaker}
              className={`flex-1 p-2 rounded-lg transition-colors ${
                isSpeakerMuted
                  ? "bg-red-500/20 text-red-400 border border-red-400/50"
                  : "bg-white/10 text-white border border-white/20"
              }`}
            >
              {isSpeakerMuted ? (
                <VolumeX className="w-4 h-4 mx-auto" />
              ) : (
                <Volume2 className="w-4 h-4 mx-auto" />
              )}
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "none" }}>
        {JSON.stringify({ startVoiceCall })}
      </div>
    </div>
  );
};

export default VoiceCalls;