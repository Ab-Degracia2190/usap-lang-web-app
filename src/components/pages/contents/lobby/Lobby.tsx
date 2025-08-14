import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import UsapLogo from "@/assets/images/logo/usap-lang-logo.png";
import Primary from "@/components/partials/buttons/Primary";
import AnimatedBackground from "@/components/partials/background/Animated";

const Lobby: React.FC = () => {
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const navigate = useNavigate();

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const handleJoin = () => {
    navigate("/lobby/join");
  };

  const handleCreate = () => {
    navigate("/lobby/create");
  };

  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden">
      <AnimatedBackground />

      {/* Main Content */}
      <div 
        className={`relative z-10 w-full max-w-md mx-4 transform transition-all duration-1000 ease-out ${
          isVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-8 opacity-0 scale-95'
        }`}
      >
        {/* Glass Morphism Card */}
        <div className="backdrop-blur-lg bg-white/20 border border-white/30 rounded-3xl p-8 shadow-2xl hover:shadow-orange-200/30 transition-all duration-700 ease-out hover:scale-[1.02] hover:bg-white/25 hover:border-white/40">
          {/* Header with Chat Icon - Floating with Gradient Background */}
          <div className="relative text-center mb-8">
            {/* Floating Header Container */}
            <div className="relative transform animate-gentle-float">
              {/* Gradient Background behind Header */}
              <div className="absolute inset-0 -m-4 bg-gradient-to-r from-purple-400/20 via-pink-400/25 to-rose-400/20 rounded-2xl blur-sm"></div>
              <div className="absolute inset-0 -m-3 bg-gradient-to-br from-orange-300/15 via-rose-300/20 to-purple-300/15 rounded-xl"></div>
              
              {/* Header Content */}
              <div className="relative z-10 backdrop-blur-sm bg-white/10 rounded-xl p-4 border border-white/20 shadow-lg">
                <div className="inline-flex items-center justify-center w-16 h-16 mb-3">
                  <img src={UsapLogo} alt="Chat Icon" className="w-full h-full rounded-2xl shadow-lg" />
                </div>
                <h2 className="text-lg md:text-3xl font-bold mb-2 tracking-wide bg-gradient-to-r from-purple-600 to-rose-500 text-transparent bg-clip-text drop-shadow-sm">
                  USAP LANG
                </h2>
                <p className="text-[10px] md:text-xs tracking-wide bg-gradient-to-r from-gray-600 to-gray-800 text-transparent bg-clip-text">
                  NO MEETUP, JUST TALK
                </p>
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="flex flex-col md:flex-row items-center justify-center w-full gap-2">
            <div className="flex w-full transform transition-all duration-300 hover:scale-105 active:scale-95">
              <Primary 
                label="Join Lobby"
                onClick={handleJoin}
                className="bg-rose-500 hover:bg-rose-600 active:bg-rose-700"
              />
            </div>
            
            <div className="flex w-full transform transition-all duration-300 hover:scale-105 active:scale-95">
              <Primary 
                label="Create Lobby"
                onClick={handleCreate}
                className="bg-rose-500 hover:bg-rose-600 active:bg-rose-700"
              />
            </div>
          </div>

          {/* Decorative Elements */}
          <div className="absolute -top-2 -right-2 w-4 h-4 bg-gradient-to-r from-pink-400 to-purple-500 rounded-full animate-ping"></div>
          <div className="absolute -bottom-2 -left-2 w-3 h-3 bg-gradient-to-r from-blue-400 to-cyan-500 rounded-full animate-ping delay-1000"></div>
        </div>

        {/* Floating Action Hint */}
        <div className="text-center mt-6 opacity-75">
          <p className="text-gray-700/70 text-[10px] md:text-xs animate-gentle-pulse">
            Ready to connect with amazing people?
          </p>
        </div>
      </div>
    </div>
  );
};

export default Lobby;