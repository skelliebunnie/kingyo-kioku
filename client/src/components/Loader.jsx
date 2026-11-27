// src/components/Loader.jsx
// Centered animated loading indicator using lucide-react-motion's Loader icon.
import { Loader as LoaderIcon } from "lucide-react-motion";
import "../styles/components/Loader.css";

export default function Loader({ label = "Loading…" }) {
  return (
    <div className="loader" role="status">
      <LoaderIcon className="loader__icon" trigger="mount" mode="signature" size={26} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
