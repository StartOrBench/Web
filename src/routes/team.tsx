import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, Globe, Linkedin, Mail } from 'lucide-react'

export const Route = createFileRoute('/team')({
  component: TeamPage,
})

// ─── Content ──────────────────────────────────────────────────────────────
// One entry per team member, added as each bio comes in — order here is
// render order, alternating image side by position in this array.

interface TeamMember {
  name: string
  degree: string
  photo: string
  /** 'cover' crops to fill the frame (default); 'contain' shows the whole image, letterboxed. */
  photoFit?: 'cover' | 'contain'
  bio: string
  email: string
  linkedin?: string
  website?: string
}

const TEAM: Array<TeamMember> = [
  {
    name: 'Alex Zang',
    degree: 'B.S., Computer Science',
    photo: '/team/alex-zang.jpg',
    bio: `Alex is graduating with a B.S. in Computer Science and a minor in Mathematics
from the University of Utah after transferring from Grays Harbor College in
Aberdeen, WA, where he earned an A.A. degree while playing baseball. He worked
primarily as a database administrator and data engineer for Start or Bench.
Through his academic work, an internship, and personal projects, Alex has
spent extensive time designing and optimizing databases, building ETL
pipelines, running simulations, and experimenting with computer vision. Alex
thrives on finding creative solutions to problems using software, automation,
and data. He plans to pursue a career in sports, athlete performance,
transportation, or the ski industry, where he can work with data and build
software to improve quality of life. In his free time, Alex loves to watch
baseball, ski, write code, go camping, and drink coffee.`,
    email: 'alexfxzang@gmail.com',
    linkedin: 'https://www.linkedin.com/in/alexzang173/',
  },
  {
    name: 'Jacek Hacking',
    degree: 'B.S., Computer Science',
    photo: '/team/jacek-hacking.jpg',
    bio: `Jacek is graduating with a B.S. in Computer Science from the University of Utah
after transferring with an Associate's degree from Utah State University. He
worked as an L.M.T. while in school in the valley. He focused his academic
time on systems programming, AI and ML, and high performance and parallel
computing while at the University of Utah. He plans to pursue a career in
software engineering with the eventual goal of working in HPC or developing
AI/ML systems that actually make life better. In his free time he enjoys
playing basketball, hiking and camping with his dog and girlfriend, and
playing any sort of game — board, video, card, etc. — he can get his hands on.`,
    email: 'Jacekhacking@gmail.com',
    linkedin: 'https://www.linkedin.com/in/jacek-hacking-708007210',
    website: 'https://jacekhacking.com/',
  },
  {
    name: 'Arnaud Cavalletto',
    degree: 'B.S., Software Development',
    photo: '/team/arnaud-cavalletto.jpg',
    photoFit: 'contain',
    bio: `Arnaud is graduating from the University of Utah with a B.S. in Software
Development, having transferred from the University of Tennessee. On Start or
Bench, he served as the team's frontend engineer, building the interface users
interact with while also contributing to the API that powers it. That mix
reflects the focus of his academic career: full-stack application
development, along with a strong interest in mobile development. He enjoys
seeing a project through from the backend logic all the way to the screen in
someone's hand.

Arnaud is driven by building software with real-world impact: applications
that make it easier for people to get things done and reach their goals. He
believes good software should feel less like a tool you have to figure out
and more like a helpful teammate.

Away from the keyboard, Arnaud can usually be found riding his bike or rock
climbing. He's also a fan of games of every kind, from video games to card
and board games, and is always up for learning a new one.`,
    email: 'arnaudcavalletto@yahoo.com',
    linkedin: 'https://www.linkedin.com/in/arnaud-cavalletto/',
  },
]

function TeamPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/about"
          className="inline-flex items-center gap-2 text-base font-semibold text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2.5 rounded-xl transition-colors mb-8"
        >
          <ArrowLeft size={18} className="text-green-400" />
          Back to about
        </Link>

        <div className="text-center mb-14">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            The team
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto leading-relaxed">
            Three capstone students behind Start or Bench.
          </p>
        </div>

        <div className="space-y-12">
          {TEAM.map((member, index) => (
            <MemberCard key={member.name} member={member} reversed={index % 2 === 1} />
          ))}
        </div>
      </div>
    </div>
  )
}

function MemberCard({ member, reversed }: { member: TeamMember; reversed: boolean }) {
  return (
    <section className="bg-gray-800 border border-gray-700 rounded-2xl p-6 sm:p-8">
      <div
        className={`flex flex-col gap-6 sm:gap-8 ${
          reversed ? 'sm:flex-row-reverse' : 'sm:flex-row'
        }`}
      >
        <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl border border-gray-700 bg-gray-900 flex-shrink-0 mx-auto sm:mx-0 overflow-hidden">
          <img
            src={member.photo}
            alt={member.name}
            className={`w-full h-full ${
              member.photoFit === 'contain' ? 'object-contain' : 'object-cover object-top'
            }`}
          />
        </div>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-white">{member.name}</h2>
          <p className="text-base text-green-400 font-medium mb-3">{member.degree}</p>
          <p className="text-base text-gray-300 leading-relaxed whitespace-pre-line">
            {member.bio}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-5 pt-5 border-t border-gray-700">
            <a
              href={`mailto:${member.email}`}
              className="group inline-flex items-center gap-2 text-base font-medium text-white bg-gray-700 hover:bg-green-600 border border-gray-600 hover:border-green-600 px-3.5 py-2 rounded-lg transition-colors"
            >
              <Mail size={17} className="text-green-400 group-hover:text-white transition-colors" />
              {member.email}
            </a>
            {member.linkedin && (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-base font-medium text-white bg-gray-700 hover:bg-green-600 border border-gray-600 px-3.5 py-2 rounded-lg transition-colors"
              >
                <Linkedin size={17} className="text-green-400 group-hover:text-white transition-colors" />
                LinkedIn
              </a>
            )}
            {member.website && (
              <a
                href={member.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-base font-medium text-white bg-gray-700 hover:bg-green-600 border border-gray-600 px-3.5 py-2 rounded-lg transition-colors"
              >
                <Globe size={17} className="text-green-400 group-hover:text-white transition-colors" />
                Website
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
