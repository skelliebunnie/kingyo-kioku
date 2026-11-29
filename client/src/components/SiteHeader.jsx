import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";

import { ChevronDown, LogOut, UserIcon, NotebookText, LogIn, Search } from "lucide-react";

import "../styles/components/SiteHeader.css";

const Navbar = () => {
  const { user, logout } = useAuth();
  const userMenuRef = useRef(null);
  
  useEffect(() => {
    function closeOnOutsideClick(event) {
      const menu = userMenuRef.current;

      if (menu?.open && !menu.contains(event.target)) {
        menu.open = false;
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape" && userMenuRef.current) {
        userMenuRef.current.open = false;
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <header className="site-header">
      <h1 className="site-title">
        <Link to="/">
          <span>金魚</span>
          <img src="/assets/goldfish.png" width="100" />
          <span>記憶</span>
        </Link>
      </h1>

      <div className="nav-set">
        {user ? (
          <nav className="site-nav">
            <ul className="menu">
              <li>
                <Link to="/study" className="icon-link">
                  <NotebookText /> Study
                </Link>
              </li>
              <li>
                <Link to="/search" className="icon-link">
                  <Search /> Search
                </Link>
              </li>
            </ul>

            <details ref={userMenuRef} className="user-menu">
              <summary className="icon-link">
                <UserIcon />
                <span>{user.username}</span>
                <ChevronDown className="user-menu__chevron" />
              </summary>

              <div className="user-menu__panel" role="menu">
                <Link to="/profile" role="menuitem">
                  <UserIcon /> Stats
                </Link>
                <button type="button" role="menuitem" onClick={logout}>
                  <LogOut /> <span>Logout</span>
                </button>
              </div>
            </details>
          </nav>
        ) : (
          <Link to="/login" className="icon-link">
            <LogIn /> Log in
          </Link>
        )}
      </div>
    </header>
  );
};

export default Navbar;