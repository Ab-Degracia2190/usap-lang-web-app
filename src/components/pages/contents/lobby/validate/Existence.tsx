import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import { validateForm } from "@/base/validators/validator";
import UsapLogo from "@/assets/images/logo/usap-lang-logo.png";
import Text from "@/components/partials/inputs/Text";
import Primary from "@/components/partials/buttons/Primary";
import AnimatedBackground from "@/components/partials/background/Animated";

interface LocationState {
  pin?: string;
  isCreating?: boolean;
  isJoining?: boolean;
}

const Existence: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  
  const [display_name, setUsername] = useState<string>("");
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [serverValidated, setServerValidated] = useState<boolean>(false);
  const [isValidatingServer, setIsValidatingServer] = useState<boolean>(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  
  const CHAT_SOCKET = import.meta.env.VITE_APP_URL_CHAT_SOCKET as string;
  const serverPin = state?.pin || "";
  const isCreating = state?.isCreating || false;

  useEffect(() => {
    // Redirect if no pin or state provided
    if (!serverPin) {
      navigate("/");
      return;
    }

    // Initialize socket connection
    const newSocket = io(CHAT_SOCKET);
    setSocket(newSocket);
    setIsVisible(true);
    
    // Only validate server if joining (not creating)
    if (!isCreating) {
      validateServerPin(newSocket);
    } else {
      setServerValidated(true);
    }

    return () => {
      newSocket.close();
    };
  }, []);

  const validateServerPin = (socketInstance: Socket) => {
    setIsValidatingServer(true);
    
    // Validate server PIN on component mount (only for joining)
    socketInstance.emit('validate-server', { serverPin }, (response: { exists: boolean; message: string }) => {
      setIsValidatingServer(false);
      
      if (!response.exists) {
        // If server doesn't exist, show error and redirect to home
        setErrors({ server: "Server with that PIN does not exist. Please check the PIN or create a new server." });
        setTimeout(() => {
          navigate("/");
        }, 3000);
      } else {
        setServerValidated(true);
      }
    });
  };

  const setUserAndJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = { display_name };
    const requiredFields = { display_name: true };
    const validationErrors = validateForm(formData, requiredFields) as { [key: string]: string };

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setIsSubmitting(false);
      return;
    }

    setErrors({});
    
    try {
      if (socket) {
        socket.emit("join", 
          { username: display_name, serverPin, isCreating }, 
          (response: { success: boolean; message: string }) => {
            if (response.success) {
              // Navigate to chat room with only serializable data
              // The socket will be recreated in the chat room component
              navigate("/lobby/chat-room", { 
                state: { 
                  username: display_name, 
                  serverPin,
                  socketUrl: CHAT_SOCKET // Pass the socket URL instead of the socket instance
                } 
              });
            } else {
              setErrors({ display_name: response.message || "Failed to join chat. Please try again." });
            }
            setIsSubmitting(false);
          }
        );
      }
    } catch (error) {
      console.error("Error joining chat:", error);
      setErrors({ display_name: "Failed to join chat. Please try again." });
      setIsSubmitting(false);
    }
  };

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    if (errors.display_name) {
      setErrors(prev => ({ ...prev, display_name: "" }));
    }
  };

  const handleBack = () => {
    navigate("/");
  };

  if (isValidatingServer) {
    return (
      <div className="relative flex h-screen items-center justify-center overflow-hidden">
        <AnimatedBackground />
        <div className="relative z-10 text-center">
          <div className="backdrop-blur-lg bg-white/20 border border-white/30 rounded-3xl p-8 shadow-2xl">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
            <p className="text-gray-900 font-medium">Validating server...</p>
          </div>
        </div>
      </div>
    );
  }

  if (errors.server) {
    return (
      <div className="relative flex h-screen items-center justify-center overflow-hidden">
        <AnimatedBackground />
        <div className="relative z-10 w-full max-w-md mx-4">
          <div className="backdrop-blur-lg bg-white/20 border border-white/30 rounded-3xl p-8 shadow-2xl text-center">
            <div className="text-red-600 mb-4">
              <svg className="w-16 h-16 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Server Not Found</h3>
            <p className="text-gray-700 mb-4">{errors.server}</p>
            <p className="text-sm text-gray-600">Redirecting back...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden">
      <AnimatedBackground />

      <div 
        className={`relative z-10 w-full max-w-md mx-4 transform transition-all duration-1000 ease-out ${
          isVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-8 opacity-0 scale-95'
        }`}
      >
        <div className="backdrop-blur-lg bg-white/20 border border-white/30 rounded-3xl p-8 shadow-2xl hover:shadow-orange-200/30 transition-all duration-700 ease-out hover:scale-[1.02] hover:bg-white/25 hover:border-white/40">
          <div className="text-center mb-5">
            <div className="inline-flex items-center justify-center w-16 h-16 mb-4">
              <img src={UsapLogo} alt="Chat Icon" className="w-full h-full rounded-2xl" />
            </div>
            <h2 className="text-lg md:text-3xl font-bold text-gray-900 mb-2 tracking-wide">
              {isCreating ? "Create" : "Join"} Server: {serverPin}
            </h2>
            <p className="text-gray-700/80 text-[10px] md:text-xs">
              {isCreating ? "Enter your name to create and start the chat" : "Enter your name to start chatting"}
            </p>
          </div>

          <form onSubmit={setUserAndJoin} noValidate className="space-y-4">
            <div className="group">
              <div className="transform transition-all duration-300 hover:scale-102 focus-within:scale-102">
                <Text
                  label="Your Display Name"
                  placeholder="Enter your name"
                  value={display_name}
                  onChange={handleUsernameChange}
                  className="bg-white"
                  required
                  error={errors.display_name}
                />
              </div>
            </div>
            
            <div className="flex flex-col md:flex-row items-center justify-center w-full gap-2 mt-4">
              <Primary 
                label="Back"
                type="button"
                onClick={handleBack}
                className="w-full bg-gray-500 hover:bg-gray-600 active:bg-gray-700"
              />
              <Primary 
                label={isSubmitting ? (isCreating ? "Creating..." : "Joining...") : (isCreating ? "Create Chat" : "Join Chat")}
                type="submit"
                disabled={isSubmitting || !serverValidated}
                className="w-full bg-rose-500 hover:bg-rose-600 active:bg-rose-700"
              />
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Existence;