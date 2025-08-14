import { Socket } from "socket.io-client";

interface Peer {
  connection: RTCPeerConnection;
  stream?: MediaStream;
}

export class CallManager {
  private socket: Socket;
  private peers: Map<string, Peer>;
  private activeCallId: string | null = null;
  private onRemoteStreamCallback: (userId: string, stream: MediaStream) => void;

  constructor(socket: Socket) {
    this.socket = socket;
    this.peers = new Map();
    this.onRemoteStreamCallback = () => {};
    this.activeCallId = null;
  }

  setActiveCallId(callId: string) {
    this.activeCallId = callId;
  }

  setOnRemoteStreamCallback(callback: (userId: string, stream: MediaStream) => void) {
    this.onRemoteStreamCallback = callback;
  }

  private createPeerConnection(userId: string): RTCPeerConnection {
    const config: RTCConfiguration = {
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

    const pc = new RTCPeerConnection(config);

    pc.onicecandidate = (event) => {
      if (event.candidate && this.activeCallId) {
        this.socket.emit("ice-candidate", {
          candidate: event.candidate.toJSON(),
          targetUserId: userId,
          callId: this.activeCallId,
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      this.onRemoteStreamCallback(userId, stream);
    };

    pc.oniceconnectionstatechange = () => {
      if (
        pc.iceConnectionState === "failed" ||
        pc.iceConnectionState === "disconnected"
      ) {
        console.warn(`ICE connection failed for ${userId}`);
      }
    };

    return pc;
  }

  addStreamToPeers(stream: MediaStream) {
    this.peers.forEach((peer, _) => {
      stream.getTracks().forEach((track) => {
        if (track.readyState === "live") {
          peer.connection.addTrack(track, stream);
        }
      });
    });
  }

  async createOffer(userId: string, callType: "video" | "voice") {
    if (!this.activeCallId) {
      console.error("No active call ID set");
      return;
    }

    let pc = this.peers.get(userId)?.connection;
    if (!pc) {
      pc = this.createPeerConnection(userId);
      this.peers.set(userId, { connection: pc });
    }

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: callType === "voice" || callType === "video",
        offerToReceiveVideo: callType === "video",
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

      this.socket.emit("call-offer", {
        offer,
        targetUserId: userId,
        callId: this.activeCallId,
      });
    } catch (error: any) {
      console.error("Error creating offer:", error);
      throw new Error(`Failed to create offer: ${error.message}`);
    }
  }

  async handleRemoteOffer(
    offer: RTCSessionDescriptionInit,
    fromUserId: string,
    callId: string,
    localStream: MediaStream
  ) {
    if (this.activeCallId !== callId) {
      console.warn(`Invalid call ID: ${callId}`);
      return;
    }

    let peer = this.peers.get(fromUserId);
    if (!peer) {
      const connection = this.createPeerConnection(fromUserId);
      peer = { connection, stream: localStream };
      this.peers.set(fromUserId, peer);
    }

    try {
      await peer.connection.setRemoteDescription(offer);
      localStream.getTracks().forEach((track) => {
        if (track.readyState === "live") {
          peer!.connection.addTrack(track, localStream);
        }
      });

      const answer = await peer.connection.createAnswer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await peer.connection.setLocalDescription(answer);

      await new Promise((resolve) => {
        if (peer!.connection.iceGatheringState === "complete") {
          resolve(null);
        } else {
          peer!.connection.onicegatheringstatechange = () => {
            if (peer!.connection.iceGatheringState === "complete") {
              resolve(null);
            }
          };
        }
      });

      this.socket.emit("call-answer", {
        answer,
        targetUserId: fromUserId,
        callId,
      });
    } catch (error: any) {
      console.error("Error handling remote offer:", error);
      throw new Error(`Failed to handle remote offer: ${error.message}`);
    }
  }

  async handleRemoteAnswer(answer: RTCSessionDescriptionInit, fromUserId: string) {
    const peer = this.peers.get(fromUserId);
    if (!peer) {
      console.warn(`No peer connection found for ${fromUserId}`);
      return;
    }

    try {
      await peer.connection.setRemoteDescription(answer);
    } catch (error: any) {
      console.error("Error handling remote answer:", error);
      throw new Error(`Failed to handle remote answer: ${error.message}`);
    }
  }

  async handleIceCandidate(candidate: RTCIceCandidateInit, fromUserId: string) {
    const peer = this.peers.get(fromUserId);
    if (!peer) {
      console.warn(`No peer connection found for ${fromUserId}`);
      return;
    }

    try {
      await peer.connection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error: any) {
      console.error("Error handling ICE candidate:", error);
    }
  }

  cleanup() {
    this.peers.forEach((peer, userId) => {
      peer.connection.close();
      this.peers.delete(userId);
    });
    this.activeCallId = null;
  }
}