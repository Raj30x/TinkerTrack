import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import boardPoster from './board-poster.png';
import './landing.css';

export default function LandingPage() {
  const viewerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !window.WebGL2RenderingContext) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    import('./viewer').then(({ mountViewer }) => {
      if (!disposed) stop = mountViewer(viewer);
    }).catch(() => { /* The board poster stays visible if WebGL is unavailable. */ });
    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

  return (
    <div id="top" className="landing-page">
    <a className="skip" href="#main">Skip to content</a>
      <header className="header">
        <div className="shell nav">
          <a className="brand" href="#top"><img src="/favicon.svg" alt="" width="37" height="37" />TinkerTrack</a>
          <nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#workflow">How it works</a><a href="#idea-lab">The lab</a></nav>
          <div className="nav-actions">
            <ThemeToggle className="icon-button" />
            <Link className="button quiet" to="/login">Log in <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </header>
      <main id="main">
        <div className="hero-band">
        <section className="hero shell" aria-labelledby="title">
          <div className="hero-copy">
            <p className="eyebrow"><span></span> AICTE IDEA Lab</p>
            <h1 id="title">Tinker<span>Track</span></h1>
            <p className="tagline">The parts you need.<br />Ready for your next build.</p>
            <p className="lede">Students from every department can find components, request a loan and track return dates in one place.</p>
            <div className="actions">
              <Link className="button primary" to="/register/student">Create student account <span aria-hidden="true">↗</span></Link>
              <a className="button quiet" href="#workflow">See how it works <span aria-hidden="true">↓</span></a>
            </div>
            <p className="campus">PES’s Modern College of Engineering <span>·</span> Shivajinagar, Pune</p>
          </div>
          <figure ref={viewerRef} className="viewer" id="viewer" aria-labelledby="model-label">
            <figcaption className="viewer-head">
              <span id="model-label">Microcontroller development board</span>
              <span id="viewer-mode">Board preview</span>
            </figcaption>
            <div className="stage" id="stage">
              <img className="poster" src={boardPoster} width="900" height="750" alt="Indigo microcontroller board with a silver USB-C socket, gold pins, and copper circuit traces" />
              <canvas id="model" hidden aria-label="Interactive 3D view of a microcontroller development board" role="img"></canvas>
            </div>
            <div className="viewer-controls" id="viewer-controls" hidden>
              <span>Drag to rotate</span>
              <div className="control-set">
                <button className="icon-button" id="left" type="button" aria-label="Rotate board left">←</button>
                <button className="icon-button" id="right" type="button" aria-label="Rotate board right">→</button>
                <button id="play" type="button">Pause rotation</button>
              </div>
            </div>
          </figure>
        </section>
        </div>
        <section id="platform" className="features shell" aria-labelledby="features-title">
          <div className="section-intro">
            <p className="eyebrow">Lab inventory</p>
            <h2 id="features-title">Plan your time at the lab.</h2>
            <p>Check availability before your visit and follow each request through approval, pickup, and return.</p>
          </div>
          <dl className="feature-list">
            <div><dt>Find components</dt><dd>Browse the inventory and check what’s available for your project.</dd></div>
            <div><dt>Follow requests</dt><dd>See which requests are pending or approved and when you can pick up your parts.</dd></div>
            <div><dt>Track returns</dt><dd>See what you’ve borrowed, check due dates, and stay on top of reminders.</dd></div>
          </dl>
        </section>
        <section id="workflow" className="workflow">
          <div className="shell workflow-inner">
            <div className="section-intro">
              <p className="eyebrow">How it works</p>
              <h2>From request<br />to return.</h2>
              <p>Use your student account to manage your lab requests.</p>
            </div>
            <ol>
              <li><div><h3>Select and request</h3><p>Choose the parts you need and submit a component request.</p></div></li>
              <li><div><h3>Collect approved items</h3><p>Check your request status and pickup reminder before visiting the lab.</p></div></li>
              <li><div><h3>Return borrowed items</h3><p>Check your due dates and bring your components back when your work is done.</p></div></li>
            </ol>
          </div>
        </section>
        <section id="idea-lab" className="idea-lab shell">
          <div className="idea-lab-card">
            <div><p className="eyebrow">About the lab</p><h2>AICTE IDEA Lab</h2>
            <p>At PES’s Modern College of Engineering, students from all departments can work together in the AICTE IDEA Lab. With tools, prototyping facilities and guidance from mentors, students can build and test their ideas.</p>
            <a className="button quiet" href="https://www.moderncoe.edu.in/aicte-idea-lab">Explore the AICTE IDEA Lab <span aria-hidden="true">↗</span></a></div>
            <img className="lab-photo" src="/images/auth/lab-2.webp" alt="Students working at computers in a campus lab" width="1280" height="486" loading="lazy" />
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="shell">
          <div className="footer-main">
            <div>
              <a className="brand" href="#top"><img src="/favicon.svg" alt="" width="33" height="33" />TinkerTrack</a>
              <p>Lab inventory and component borrowing</p>
            </div>
            <div><p className="footer-title">Built for</p><p>AICTE IDEA Lab<br />PES’s Modern College of Engineering<br />Shivajinagar, Pune</p></div>
            <nav aria-label="Footer navigation"><a href="#workflow">How it works</a><Link to="/login">Log in</Link><Link to="/register/student">Student signup</Link></nav>
          </div>
          <div className="footer-end"><strong>Developed by Team R2Duo</strong><a href="#top">Back to top <span aria-hidden="true">↑</span></a></div>
        </div>
      </footer>
    </div>
  );
}
