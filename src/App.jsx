import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/home";
import AdminPage from "./pages/adminpage";
import StudentPage from "./pages/studentpage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Default route */}
        <Route path="/" element={<Home />} />
        <Route path="/adminpage" element={<AdminPage />} />
        <Route path="/studentpage" element={<StudentPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
