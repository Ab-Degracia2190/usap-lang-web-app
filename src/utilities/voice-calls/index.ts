export class AudioProcessor {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private merger: ChannelMergerNode | null = null;

  async initializeAudioContext(stream: MediaStream): Promise<boolean> {
    try {
      this.cleanup();
      
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 48000,
        latencyHint: "interactive"
      });

      // Configure audio processing chain with echo cancellation
      this.source = this.audioContext.createMediaStreamSource(stream);
      this.splitter = this.audioContext.createChannelSplitter(2);
      this.merger = this.audioContext.createChannelMerger(2);
      this.gainNode = this.audioContext.createGain();
      this.analyser = this.audioContext.createAnalyser();

      // Set up processing with proper channel routing
      this.source.connect(this.splitter);
      this.splitter.connect(this.merger, 0, 0);
      this.merger.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
      
      // Don't connect back to destination to avoid echo
      // this.gainNode.connect(this.audioContext.destination);

      this.analyser.fftSize = 256;
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

      return true;
    } catch (error) {
      console.error("Audio processor error:", error);
      this.cleanup();
      return false;
    }
  }

  async resumeAudioContext(): Promise<void> {
    if (this.audioContext && this.audioContext.state === "suspended") {
      try {
        await this.audioContext.resume();
        console.log("AudioContext resumed");
      } catch (error) {
        console.error("Failed to resume AudioContext:", error);
      }
    }
  }

  getAudioLevel(): number {
    if (
      !this.analyser ||
      !this.dataArray ||
      !this.audioContext ||
      this.audioContext.state !== "running"
    ) {
      console.warn("Audio processor not initialized or not running");
      return 0;
    }

    try {
      this.analyser.getByteFrequencyData(this.dataArray);

      let sum = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        sum += this.dataArray[i];
      }

      const level = sum / this.dataArray.length / 255;
      return Math.max(0, Math.min(1, level * 3)); // Amplify level for better detection
    } catch (error) {
      console.error("Error getting audio level:", error);
      return 0;
    }
  }

  setGain(value: number) {
    if (this.gainNode && this.audioContext) {
      this.gainNode.gain.setValueAtTime(value, this.audioContext.currentTime);
      console.log(`Set gain to ${value}`);
    }
  }

  cleanup() {
    try {
      if (this.source) {
        this.source.disconnect();
        this.source = null;
      }

      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }

      if (this.analyser) {
        this.analyser.disconnect();
        this.analyser = null;
      }

      if (this.audioContext && this.audioContext.state !== "closed") {
        this.audioContext.close();
        this.audioContext = null;
      }

      this.dataArray = null;
      console.log("Successfully cleaned up audio processor");
    } catch (error) {
      console.error("Error during audio processor cleanup:", error);
    }
  }

  isInitialized(): boolean {
    return !!(
      this.audioContext &&
      this.analyser &&
      this.dataArray &&
      this.gainNode &&
      this.audioContext.state === "running"
    );
  }

  getAudioContextState(): string {
    return this.audioContext?.state || "not initialized";
  }
}