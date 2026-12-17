import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { FiMenu, FiX, FiLogOut, FiUser } from "react-icons/fi";
import { MdDarkMode, MdLightMode } from "react-icons/md";
import { useAuthStore } from "../../context/authStore";
import { useThemeStore } from "../../context/themeStore";

export default function Header() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    await logout();
    navigate("/auth/login");
  };

  return (
    <header className="bg-white dark:bg-dark-800 shadow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          {/* Logo */}
          <Link to="/" className="whitespace-nowrap text-lg font-bold text-blue-600 dark:text-blue-400 sm:text-2xl">
            Voice of Light
          </Link>

          {/* Navigation - Desktop */}
          <nav className="hidden xl:flex gap-4">
            <Link to="/" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Home
            </Link>
            <Link to="/about" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              About
            </Link>
            <Link to="/our-music" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Our Music
            </Link>
            <Link to="/events" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Events
            </Link>
            <Link to="/gallery" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Gallery
            </Link>
            <Link to="/blog" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Blog
            </Link>
            <Link to="/join-us" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Join Us
            </Link>
            <Link to="/contact" className="text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Contact
            </Link>
          </nav>

          {/* Right Side */}
          <div className="flex items-center gap-4">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg"
            >
              {isDark ? <MdLightMode size={20} /> : <MdDarkMode size={20} />}
            </button>

            {/* Auth Buttons */}
            {user ? (
              <div className="hidden items-center gap-4 sm:flex">
                <div className="hidden sm:block text-right">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{user.email}</p>
                </div>
                <div className="flex gap-2">
                  {user.role === "admin" || user.role === "super-admin" ? (
                    <Link
                      to="/admin/dashboard"
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Admin
                    </Link>
                  ) : (
                    <Link
                      to="/member/dashboard"
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      My Dashboard
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    aria-label="Sign out"
                    title="Sign out"
                    className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg"
                  >
                    <FiLogOut size={20} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="hidden gap-2 sm:flex">
                <Link
                  to="/auth/login"
                  className="px-4 py-2 text-blue-600 border border-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-dark-700"
                >
                  Member Login
                </Link>
                <Link
                  to="/auth/register"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              className="xl:hidden p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <nav className="xl:hidden pb-4 flex flex-col gap-4">
            <Link to="/" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Home
            </Link>
            <Link to="/about" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              About
            </Link>
            <Link to="/our-music" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Our Music
            </Link>
            <Link to="/events" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Events
            </Link>
            <Link to="/gallery" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Gallery
            </Link>
            <Link to="/blog" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Blog
            </Link>
            <Link to="/join-us" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Join Us
            </Link>
            <Link to="/contact" onClick={() => setMobileMenuOpen(false)} className="text-gray-600 dark:text-gray-300 hover:text-blue-600">
              Contact
            </Link>
            {user ? <>
              <Link to={user.role === "admin" || user.role === "super-admin" ? "/admin/dashboard" : "/member/dashboard"} onClick={() => setMobileMenuOpen(false)} className="font-medium text-blue-700 dark:text-blue-300">
                {user.role === "admin" || user.role === "super-admin" ? "Admin Dashboard" : "My Dashboard"}
              </Link>
              <button onClick={handleLogout} className="self-start font-medium text-gray-700 dark:text-gray-300">Sign out</button>
            </> : <>
              <Link to="/auth/login" onClick={() => setMobileMenuOpen(false)} className="font-medium text-blue-700 dark:text-blue-300">Member Login</Link>
              <Link to="/auth/register" onClick={() => setMobileMenuOpen(false)} className="font-medium text-blue-700 dark:text-blue-300">Register</Link>
            </>}
          </nav>
        )}
      </div>
    </header>
  );
}
