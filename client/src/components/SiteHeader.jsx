import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";

import { ChevronDown, LogOut, UserIcon, NotebookText, LogIn, Search, Languages, WholeWord } from "lucide-react";

import "../styles/components/SiteHeader.css";

const Navbar = () => {
  const { user, logout } = useAuth();
  const userMenuRef = useRef(null);
  const studyMenuRef = useRef(null);
  
  useEffect(() => {
    function closeOnOutsideClick(event) {
      const userMenu = userMenuRef.current;
      const studyMenu = studyMenuRef.current;

      if (userMenu?.open && !userMenu.contains(event.target)) {
        userMenu.open = false;
      }
      
      if (studyMenu?.open && !studyMenu.contains(event.target)) {
        studyMenu.open = false;
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape" && userMenuRef.current) {
        userMenuRef.current.open = false;
        studyMenuRef.current.open = false;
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
        <div className="search">
          <Link to="/search" className="icon-link">
            <Search /> Search
          </Link>
        </div>
        {user ? (
          <nav className="site-nav">
            <div className="study">
              <Link to="/study" role="menuitem" className="icon-link">
                <NotebookText /> Study
              </Link>
            </div>
            {/* <details ref={studyMenuRef} className="user-menu">
              <summary className="icon-link">
                <NotebookText />
                <span>Study</span>
                <ChevronDown className="user-menu__chevron" />
              </summary>

              <div className="user-menu__panel" role="menu">
                <Link to="/study" role="menuitem">
                  <Languages /> Kanji
                </Link>
                <Link to="/word-study" role="menuitem">
                  <WholeWord /> Vocabulary
                </Link>
              </div>
            </details> */}
            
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