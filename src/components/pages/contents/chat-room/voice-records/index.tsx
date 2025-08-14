import React, { useState, useRef } from "react";
import { Mic, MicOff } from "lucide-react";
import { VoiceRecordingManager } from "@/utilities/voice-records";

interface VoiceRecordsProps {
  isConnected: boolean;
  onVoiceRecordComplete: (attachment: {
    type: 'voice';
    name: string;
    data: string;
    duration: number;
  }) => void;
}

const VoiceRecords: React.FC<VoiceRecordsProps> = ({ 
  isConnected, 
  onVoiceRecordComplete 
}) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingStartTime, setRecordingStartTime] = useState<number>(0);
  const voiceRecorderRef = useRef<VoiceRecordingManager | null>(null);

  const startVoiceRecording = async () => {
    if (isRecording) return;
    try {
      voiceRecorderRef.current = new VoiceRecordingManager();
      await voiceRecorderRef.current.startRecording();
      setIsRecording(true);
      setRecordingStartTime(Date.now());
    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Failed to start recording. Please check microphone permissions.');
    }
  };

  const stopVoiceRecording = async () => {
    if (!isRecording) return;
    try {
      if (voiceRecorderRef.current) {
        const audioBlob = await voiceRecorderRef.current.stopRecording();
        const duration = Math.round((Date.now() - recordingStartTime) / 1000);
        if (duration >= 1) { // Only send if recording is at least 1 second
          const reader = new FileReader();
          reader.onload = (e) => {
            const attachment = {
              type: 'voice' as const,
              name: `voice-${Date.now()}.webm`,
              data: e.target?.result as string,
              duration
            };
            onVoiceRecordComplete(attachment);
          };
          reader.readAsDataURL(audioBlob);
        }
        voiceRecorderRef.current.cleanup();
        voiceRecorderRef.current = null;
      }
      setIsRecording(false);
      setRecordingStartTime(0);
    } catch (error) {
      console.error('Failed to stop recording:', error);
      setIsRecording(false);
      setRecordingStartTime(0);
    }
  };

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (voiceRecorderRef.current) {
        voiceRecorderRef.current.cleanup();
      }
    };
  }, []);

  return (
    <button 
      type="button"
      onMouseDown={startVoiceRecording}
      onMouseUp={stopVoiceRecording}
      onTouchStart={startVoiceRecording}
      onTouchEnd={stopVoiceRecording}
      className={`flex-shrink-0 p-2 rounded-full transition-colors ${
        isRecording ? 'bg-red-500/30 scale-110' : 'hover:bg-white/10'
      }`}
      disabled={!isConnected}
    >
      {isRecording ? (
        <MicOff className="h-5 w-5 text-red-400 animate-pulse" />
      ) : (
        <Mic className="h-5 w-5 text-white" />
      )}
    </button>
  );
};

export default VoiceRecords;