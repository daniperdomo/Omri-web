import React from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import ShowcaseSection from './components/ShowcaseSection';
import LatestDropsSection from './components/LatestDropsSection';
import Footer from './components/Footer';

export default function App() {
  return (
    <div className="app-container">
      {/* Sticky Header Navbar */}
      <Navbar cartCount={2} />

      {/* Primary Hero Section */}
      <Hero />

      {/* Section 2: Feature Showcase Grid (Brands) */}
      <ShowcaseSection />

      {/* Section 3: Latest Drops Section (4-Column Grid) */}
      <LatestDropsSection />

      {/* Footer Section */}
      <Footer />
    </div>
  );
}
