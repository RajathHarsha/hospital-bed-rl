import axios from "axios";
const api = axios.create({ baseURL: "http://127.0.0.1:8000" });
export const allocate = (data) => api.post("/allocate", data);
export const healthCheck = () => api.get("/health");
export default api;