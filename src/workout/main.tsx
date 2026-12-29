import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { WorkoutOfTheDay } from "./WorkoutOfTheDay";
import "../styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <WorkoutOfTheDay />
    </HashRouter>
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}workout/sw.js`).catch(() => { /* Still works online. */ });
}
