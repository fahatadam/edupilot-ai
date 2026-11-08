'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ArrowUpRight,
  BookOpen,
  Compass,
  GraduationCap,
  ScanText,
  Menu,
  Building2,
  UserRound,
  BriefcaseBusiness,
} from 'lucide-react';
import { motion, useReducedMotion, useScroll, useMotionValueEvent } from 'framer-motion';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@edupilot/ui';
import { LandingBrand } from './primitives';
import s from './landing.module.css';
const links = [
  { href: '#modules', text: 'Platform' },
  { href: '#solutions', text: 'Solutions' },
  { href: '#how-it-works', text: 'How It Works' },
  { href: '#institutions', text: 'For Institutions' },
  { href: '#about', text: 'About' },
];
export function Navbar() {
  const [scrolled, setScrolled] = useState(false),
    [active, setActive] = useState(''),
    [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (value) => setScrolled(value > 36));
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive('#' + entry.target.id);
      },
      { rootMargin: '-15% 0px -65% 0px' },
    );
    links.forEach(({ href }) => {
      const section = document.querySelector(href);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  return (
    <header className={[s.navbar, scrolled ? s.navbarScrolled : ''].join(' ')}>
      <div className={s.navInner}>
        <LandingBrand />
        <nav className={s.desktopNav} aria-label="Main navigation">
          <DropdownMenu>
            <DropdownMenuTrigger
              className={s.navTrigger}
              aria-current={active === '#modules' ? 'location' : undefined}
            >
              Platform
              <ChevronDown size={13} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className={s.navDropdown}>
              <div className={s.dropdownEyebrow}>YOUR CONNECTED TOOLKIT</div>
              {[
                {
                  icon: BookOpen,
                  text: 'EduTutor',
                  detail: 'Make difficult concepts click',
                  href: '#module-edututor',
                },
                {
                  icon: Compass,
                  text: 'EduPilot Mentor',
                  detail: 'Give your ambitions direction',
                  href: '#mentor',
                },
                {
                  icon: GraduationCap,
                  text: 'Learning Academy',
                  detail: 'Turn learning into practical skills',
                  href: '#module-academy',
                },
                {
                  icon: ScanText,
                  text: 'ResearchMate',
                  detail: 'Research with purpose · coming soon',
                  href: '#module-researchmate',
                },
              ].map(({ icon: Icon, text, detail, href }) => (
                <DropdownMenuItem asChild key={text}>
                  <a href={href} className={s.dropdownLink}>
                    <Icon size={20} />
                    <span>
                      <strong>{text}</strong>
                      <small>{detail}</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </a>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild>
                <a href="#modules" className={s.dropdownAll}>
                  Explore all 11 modules
                  <ArrowUpRight size={15} />
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger
              className={s.navTrigger}
              aria-current={active === '#solutions' ? 'location' : undefined}
            >
              Solutions
              <ChevronDown size={13} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className={s.navDropdown}>
              {[
                { icon: UserRound, text: 'For students & researchers', href: '#solutions' },
                {
                  icon: BriefcaseBusiness,
                  text: 'For your professional future',
                  href: '#practice',
                },
                { icon: Building2, text: 'For institutions', href: '#institutions' },
              ].map(({ icon: Icon, text, href }) => (
                <DropdownMenuItem asChild key={text}>
                  <a href={href} className={s.dropdownLink}>
                    <Icon size={19} />
                    <span>{text}</span>
                    <ArrowUpRight size={15} />
                  </a>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {links.slice(2).map(({ href, text }) => (
            <a href={href} key={href} aria-current={active === href ? 'location' : undefined}>
              {text}
            </a>
          ))}
        </nav>
        <div className={s.navActions}>
          <Link href="/login" className={s.loginLink}>
            Log In
          </Link>
          <Link href="/register" className={s.navCta}>
            Get Started
            <ArrowUpRight size={15} />
          </Link>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <button type="button" className={s.menuButton} aria-label="Open navigation">
                <Menu size={23} />
              </button>
            </DialogTrigger>
            <DialogContent className={s.mobileDrawer}>
              <DialogTitle>Explore EduPilot AI</DialogTitle>
              <DialogDescription>One platform. Every step of your journey.</DialogDescription>
              <motion.nav
                aria-label="Mobile navigation"
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                {links.map(({ href, text }, i) => (
                  <a key={href} href={href} onClick={() => setOpen(false)}>
                    <span aria-hidden="true">0{i + 1}</span>
                    {text}
                    <ArrowUpRight size={18} />
                  </a>
                ))}
                <Link href="/login" onClick={() => setOpen(false)}>
                  Log In
                  <ArrowUpRight size={18} />
                </Link>
                <Link href="/register" className={s.mobileCta} onClick={() => setOpen(false)}>
                  Get Started for Free
                  <ArrowUpRight size={18} />
                </Link>
              </motion.nav>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
