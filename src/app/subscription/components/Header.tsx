interface HeaderProps {
  onLogout: () => void;
}

export default function Header({ onLogout }: HeaderProps) {
  return (
    <header className="flex items-center justify-between px-6 py-4">
      {/* Logo */}
      <div className="text-2xl font-bold">
        Intuition<span className="bg-gradient-to-r from-[#FF375F] via-[#FF375F] to-[#FF9F0A] bg-clip-text text-transparent">X</span>
      </div>

      {/* Navigation */}
      <nav className="flex items-center space-x-8">
        <a href="#" className="text-white hover:text-gray-300 transition-colors">Companion</a>
        <a href="#" className="text-white hover:text-gray-300 transition-colors">Progress</a>
        <a href="#" className="text-white hover:text-gray-300 transition-colors">Quiz</a>
        <a href="#" className="text-white hover:text-gray-300 transition-colors">Studybuddy</a>
        <a href="#" className="text-white hover:text-gray-300 transition-colors">Sessions</a>
      </nav>

      {/* Right side elements */}
      <div className="flex items-center space-x-4">
        <button className="bg-[#131313] hover:bg-[#1B1B1F] cursor-pointer text-white px-4 py-2 rounded-lg transition-colors">
          Download
        </button>
        <button 
          onClick={onLogout}
          className="bg-[#131313] hover:bg-[#1B1B1F] cursor-pointer text-white px-4 py-2 rounded-lg transition-colors"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
