"use client";

import Image from "next/image";

export default function TutorsPage() {
  return (
    <main className="min-h-screen bg-black text-white">
      <section className="mx-auto max-w-5xl px-6 pt-10 pb-20">
        <div className="flex flex-col items-center text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold text-white mb-2">Human Tutoring</h1>
          <p className="text-white/80 max-w-xl leading-relaxed mb-8">
            If you want to augment your learning with us with human tutors, we'd suggest working with our brilliant partners, The Union Education Group
          </p>

          {/* Union Education Group Partnership Card */}
          <div className="w-full max-w-md mb-4">
            <div className="p-[1px] rounded-2xl bg-gradient-to-r from-[#0A84FF] via-[#5E5CE6] via-[#BF5AF2] to-[#FF375F] to-[#FF9F0A]">
              <div className="bg-[#0f0f0f] rounded-2xl p-6 text-center flex">
                <div className=" mx-auto rounded-full justify-center">
                  <Image src="/percent.svg" alt="Percentage" width={24} height={24} />
                </div>
                <p className="text-white text-sm whitespace-nowrap">Quote IntuitionX and get 10% off across various courses</p>
              </div>
            </div>
          </div>

          {/* Visit Website Link - Outside the card */}
          <div className="mb-6 mt-3">
            <a
              href="https://www.unioneducationgroup.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm transition-colors"
            >
              <span className="text-white">Explore Courses:</span>{" "}
              <span className="text-blue-400 hover:text-blue-300">www.unioneducationgroup.com</span>
            </a>
          </div>

          {/* Coming Soon Button with rotating linear-gradient border and inner orb */}
          <button
            type="button"
            aria-label="Coming Soon"
            className="gradient-border relative overflow-hidden cursor-pointer inline-flex items-center justify-center rounded-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {/* inner content (no margin; masked by ::after) */}
            <span className="relative z-[2] inline-flex items-center gap-2 rounded-full bg-transparent px-6 sm:px-7 py-2.5">
              <span
                className="inline-block h-5 w-5 rounded-full"
                style={{
                  background: 'linear-gradient(103.59deg, #3B82F6 -43.47%, #8B5CF6 -17.11%, #A855F7 9.9%, #EC4899 36.26%, #EF4444 61.33%, #EAB308 83.19%)',
                  animation: 'spinReverse 6s linear infinite'
                }}
                aria-hidden
              />
              <span className="text-white font-medium">Coming Soon</span>
            </span>
          </button>

          {/* Illustration */}
          <div className="mt-10 sm:mt-12">
            <Image src="/tutor.svg" alt="Human tutoring illustration" width={520} height={380} priority className="w-[300px] sm:w-[380px] md:w-[460px] h-auto" />
          </div>
        </div>
      </section>

      {/* Local keyframes and ::before rotating border */}
      <style jsx>{`
        @keyframes spinReverse { 
          from { transform: rotate(0deg); } 
          to { transform: rotate(-360deg); } 
        }

        /* Animate gradient angle for smooth rotation */
        @property --angle {
          syntax: "<angle>";
          initial-value: 0deg;
          inherits: false;
        }
        @keyframes spin {
          from { --angle: 0deg; }
          to { --angle: 360deg; }
        }

        .gradient-border::before {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background-image: conic-gradient(from var(--angle, 0deg), #3B82F6 0%, #8B5CF6 19.71%, #A855F7 39.9%, #EC4899 59.62%, #EF4444 78.37%, #EAB308 94.71%, #3B82F6 100%);
          z-index: 0;
          animation: spin 3s linear infinite;
        }

      
        .gradient-border::after {
          content: '';
          position: absolute;
          inset: 2px; 
          border-radius: inherit;
          background: #111111; 
          z-index: 1;
         
        }

        
      `}</style>
    </main>
  );
}


