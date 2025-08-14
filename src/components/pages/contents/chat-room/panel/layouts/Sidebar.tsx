import React from "react";

interface SidebarProps {
  serverPin: string;
  onlineUsers: string[];
  username: string;
  isConnected: boolean;
  onLeaveServer: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  serverPin,
  onlineUsers,
  username,
  isConnected,
  onLeaveServer,
}) => {
  return (
    <div className="w-full md:w-80 bg-white/10 backdrop-blur-sm border-r border-white/20">
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
              <span className="text-sm text-white font-semibold">
                {serverPin.slice(0, 2)}
              </span>
            </div>
            <div className="ml-3">
              <h2 className="font-semibold text-white text-sm">
                Server: {serverPin}
              </h2>
              <span className="text-xs text-white/70">
                {onlineUsers.length} user(s) online
              </span>
            </div>
          </div>
          <div
            className={`w-3 h-3 rounded-full ${
              isConnected ? "bg-green-400" : "bg-red-400"
            }`}
          ></div>
        </div>
      </div>

      <div className="px-4 pb-4">
        <h3 className="text-xs font-semibold text-white/80 mb-2">
          Online Users
        </h3>
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {onlineUsers.map((user, index) => (
            <div
              key={index}
              className="flex items-center p-2 rounded-lg bg-white/5"
            >
              <div className="h-6 w-6 rounded-full bg-green-400/20 flex items-center justify-center">
                <span className="text-green-300 text-xs font-semibold">
                  {user.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="ml-2 text-xs text-white/90">
                {user}
                {user === username && (
                  <span className="text-xs text-white/50 ml-1">
                    (You)
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>

        <button
          onClick={onLeaveServer}
          className="w-full mt-4 p-2 bg-red-500/20 hover:bg-red-500/30 text-white text-xs rounded-lg transition-colors"
        >
          Leave Server
        </button>
      </div>
    </div>
  );
};

export default Sidebar;