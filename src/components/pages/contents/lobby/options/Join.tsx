// frontend/src/components/pages/contents/lobby/options/Join.tsx
import React, { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import { validateForm } from "@/base/validators/validator";
import Primary from "@/components/partials/buttons/Primary";
import AnimatedBackground from "@/components/partials/background/Animated";

const JoinLobby: React.FC = () => {
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const CHAT_SOCKET = import.meta.env.VITE_APP_URL_CHAT_SOCKET as string;
  const navigate = useNavigate();

  useEffect(() => {
    // Initialize socket connection
    const newSocket = io(CHAT_SOCKET);
    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const handleChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;

    const newDigits = [...pinDigits];
    newDigits[index] = value;
    setPinDigits(newDigits);

    if (value && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }

    if (errors.pin) {
      setErrors(prev => ({ ...prev, pin: "" }));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      const newDigits = [...pinDigits];
      newDigits[index - 1] = "";
      setPinDigits(newDigits);
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("Text");
    if (/^\d{6}$/.test(pasted)) {
      const newDigits = pasted.split("");
      setPinDigits(newDigits);

      setTimeout(() => {
        inputsRef.current[5]?.focus();
      }, 0);

      e.preventDefault();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!socket) {
      setErrors({ pin: "Connection error. Please try again." });
      return;
    }

    setIsSubmitting(true);

    const pin = pinDigits.join("");
    const formData = { pin };
    const requiredFields = { pin: true };
    const validationErrors = validateForm(formData, requiredFields) as { [key: string]: string };

    if (!/^\d{6}$/.test(pin)) {
      validationErrors.pin = "PIN must be exactly 6 digits";
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setIsSubmitting(false);
      return;
    }

    setErrors({});
    
    // Validate PIN using socket
    socket.emit('validate-pin', { pin }, (response: { exists: boolean; message: string }) => {
      setIsSubmitting(false);
      
      if (response.exists) {
        console.log("PIN validated successfully:", pin);
        // Navigate to Existence component with joining state
        navigate("/lobby/existence/validate", { 
          state: { 
            pin, 
            isJoining: true 
          } 
        });
      } else {
        console.log("PIN validation failed:", response.message);
        setErrors({ pin: "Server with this PIN does not exist. Please check the PIN and try again." });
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
        <h3 className="text-sm md:text-lg font-semibold text-gray-900 mb-4">Join Server</h3>
        <p className="text-xs md:text-sm text-gray-600 mb-6">Enter the 6-digit PIN to join the server</p>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex justify-center gap-2">
            {pinDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputsRef.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                className="w-7 h-10 md:w-10 md:h-12 text-center text-lg border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white/80 backdrop-blur-sm"
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={(e) => handlePaste(e)}
                disabled={isSubmitting}
              />
            ))}
          </div>
          {errors.pin && (
            <p className="text-xs text-red-500 text-center mt-1">{errors.pin}</p>
          )}

          <div className="flex flex-col md:flex-row items-center justify-center w-full gap-2 mt-4">
            <Primary 
              label="Back"
              type="button"
              onClick={handleBack}
              className="w-full bg-gray-500 hover:bg-gray-600 active:bg-gray-700"
              disabled={isSubmitting}
            />
            <Primary 
              label={isSubmitting ? "Validating..." : "Join"}
              type="submit"
              disabled={isSubmitting || pinDigits.join("").length !== 6}
              className="w-full bg-rose-500 hover:bg-rose-600 active:bg-rose-700"
            />
          </div>
        </form>
      </div>
    </div>
  );
};

export default JoinLobby;