import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SocketProvider } from "./context/SocketContext";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import BulkSender from "./pages/BulkSender";
import Chats from "./pages/Chats";
import Contacts from "./pages/Contacts";
import Campaigns from "./pages/Campaigns";

export default function App() {
  return (
    <SocketProvider>
      <BrowserRouter>
        <div className="flex h-screen overflow-hidden bg-[#F5FEF7]">
          <Sidebar />
          <main className="flex-1 overflow-hidden">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/bulk" element={<BulkSender />} />
              <Route path="/chats" element={<Chats />} />
              <Route path="/contacts" element={<Contacts />} />
              <Route path="/campaigns" element={<Campaigns />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </SocketProvider>
  );
}
