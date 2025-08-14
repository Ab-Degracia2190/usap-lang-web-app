// frontend/src/components/pages/contents/lobby/options/Create.tsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import Primary from "@/components/partials/buttons/Primary";
import { Copy, Check } from "lucide-react";
import AnimatedBackground from "@/components/partials/background/Animated";

const CreateLobby: React.FC = () => {
  const [pin, setPin] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const CHAT_SOCKET = import.meta.env.VITE_APP_URL_CHAT_SOCKET as string;
  const navigate = useNavigate();

  useEffect(() => {
    // Generate 6-digit PIN
    const generatedPin = Math.floor(100000 + Math.random() * 900000).toString();
    setPin(generatedPin);

    // Initialize socket connection
    const newSocket = io(CHAT_SOCKET);
    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy PIN:', err);
    }
  };

  const handleProceed = () => {
    if (!socket) {
      console.error("Socket not connected");
      return;
    }

    setIsCreating(true);
    
    // Create lobby using socket
    socket.emit('create-lobby', { pin }, (response: { success: boolean; message: string }) => {
      setIsCreating(false);
      
      if (response.success) {
        console.log("Lobby created successfully with PIN:", pin);
        // Navigate to Existence component with creating state
        navigate("/lobby/existence/validate", { 
          state: { 
            pin, 
            isCreating: true 
          } 
        });
      } else {
        console.error("Failed to create lobby:", response.message);
        // Generate new PIN and try again or show error
        const newPin = Math.floor(100000 + Math.random() * 900000).toString();
        setPin(newPin);
      }
    });
  };

  const handleBack = () => {
    navigate("/");
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <AnimatedBackground />

      {/* Modal Content */}
      <div className="relative z-10 backdrop-blur-lg bg-white/25 border border-white/30 rounded-3xl shadow-2xl w-96 max-w-[90%] p-6">
        <h3 className="text-sm md:text-lg font-semibold text-gray-900 mb-4">Create Lobby</h3>
        <p className="text-xs md:text-sm text-gray-600 mb-6">Your Lobby PIN has been generated. Share this PIN with others to let them join your lobby.</p>
        
        <div className="mb-2 md:mb-6">
          <label className="block text-xs font-medium text-gray-700 mb-2">Lobby PIN</label>
          <div className="flex">
            <div className="flex-1 px-3 py-2 border border-white/30 rounded-l-md bg-white/80 backdrop-blur-sm text-xs md:text-sm font-mono text-center">
              {pin}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 border border-l-0 border-white/30 rounded-r-md bg-white/80 backdrop-blur-sm hover:bg-white/90"
            >
              {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4 text-gray-500" />}
            </button>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row items-center justify-center w-full gap-2">
          <Primary 
            label="Back"
            type="button"
            onClick={handleBack}
            className="w-full bg-gray-500 hover:bg-gray-600 active:bg-gray-700"
            disabled={isCreating}
          />
          <Primary 
            label={isCreating ? "Creating..." : "Proceed"}
            onClick={handleProceed}
            className="w-full bg-rose-500 hover:bg-rose-600 active:bg-rose-700"
            disabled={isCreating}
          />
        </div>
      </div>
    </div>
  );
};

export default CreateLobby;