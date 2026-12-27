import { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

// Cookie wali auth ke liye har request me cookie bhejni hai
axios.defaults.withCredentials = true;

const TOKEN_KEY = 'study-planner-token';

const applyToken = (token) => {
  if (token) {
    axios.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete axios.defaults.headers.common.Authorization;
  }
};

// Page refresh ke baad bhi token wapas laga do
applyToken(localStorage.getItem(TOKEN_KEY));

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // App khulte hi check karo ki user pehle se logged in hai ya nahi
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await axios.get('/api/auth/profile');
        setUser(response.data.user);
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const saveSession = (data) => {
    if (data?.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      applyToken(data.token);
    }
    setUser(data?.user || null);
  };

  const login = async (credentials) => {
    const response = await axios.post('/api/auth/login', credentials);
    saveSession(response.data);
    return response.data;
  };

  const register = async (userData) => {
    const response = await axios.post('/api/auth/register', userData);
    saveSession(response.data);
    return response.data;
  };

    const logout = async () => {
    // Is app me login token browser me hi save hota hai, to server ko bulane ki zaroorat nahi
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('study-planner-user');
    // Pichle user ka draft doosre user ko na dikhe
    localStorage.removeItem('study-planner-profile');
    localStorage.removeItem('study-planner-syllabus');
    applyToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {loading ? <div>Loading...</div> : children}
    </AuthContext.Provider>
  );
};