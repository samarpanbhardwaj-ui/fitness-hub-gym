
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./style.css";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("FITNESS HUB ERROR:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          background: "#101113",
          color: "#F3EFE7",
          minHeight: "100vh",
          padding: "30px",
          fontFamily: "Arial, sans-serif"
        }}>
          <h2 style={{ color: "#D8BB80" }}>
            FITNESS HUB - Application Error
          </h2>
          <p>The app encountered an error:</p>
          <pre style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            color: "#C17D76"
          }}>
            {String(this.state.error)}
          </pre>
          <p>Please share this error with support.</p>
        </div>
      );
    }

    return this.props.children;
  }
}

window.addEventListener("error", (event) => {
  console.error("Global error:", event.error || event.message);
});

window.addEventListener("unhandledrejection", (event) => {
  console.error("Promise error:", event.reason);
});

const rootElement = document.getElementById("root");

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
