import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';

export default function App() {
  const [activeTab, setActiveTab] = useState('Rebajas Holiday Week');

  const popularTabs = [
    'Rebajas Holiday Week',
    'Tendencia Nueva',
    'Disfruta del fresco',
    'Viaje Ligero',
    'Tiempo de ocio'
  ];

  const popularProducts = [
    { id: 1, name: 'Xiaomi 14 Ultra', tag: 'Flagship Camera', price: '1.499,99 €', image: '📱' },
    { id: 2, name: 'Xiaomi Smart Band 8', tag: 'NFC Edition', price: '39,99 €', image: '⌚' },
    { id: 3, name: 'Xiaomi Robot Vacuum X10', tag: 'Self-emptying', price: '349,99 €', image: '🧹' },
    { id: 4, name: 'Xiaomi Electric Scooter 4 Pro', tag: '55km Range', price: '599,99 €', image: '🛴' },
  ];

  return (
    <div className="app-container">
      {/* Sticky Header Navbar */}
      <Navbar cartCount={2} />

      {/* Primary Hero Section */}
      <Hero />

      {/* Scrolling Content Section (to test & demonstrate sticky navbar) */}
      <section className="demo-section">
        <h2 className="demo-title">Productos Populares</h2>
        
        {/* Category Tabs */}
        <div className="demo-tabs">
          {popularTabs.map((tab) => (
            <div
              key={tab}
              className={`demo-tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </div>
          ))}
        </div>

        {/* Grid Preview */}
        <div className="demo-grid">
          {popularProducts.map((prod) => (
            <div key={prod.id} className="demo-card">
              <div style={{ fontSize: '48px', marginBottom: '16px', textAlign: 'center' }}>
                {prod.image}
              </div>
              <span style={{ fontSize: '12px', color: '#FF6900', fontWeight: '700', textTransform: 'uppercase' }}>
                {prod.tag}
              </span>
              <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '8px 0', color: '#191919' }}>
                {prod.name}
              </h3>
              <p style={{ fontSize: '20px', fontWeight: '800', color: '#191919', marginTop: '12px' }}>
                {prod.price}
              </p>
            </div>
          ))}
        </div>

        {/* Extra Height Content for Scrolling */}
        <div style={{ height: '800px', marginTop: '48px', background: '#ffffff', borderRadius: '20px', padding: '40px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
          <h3 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '16px' }}>
            Desplázate hacia abajo para comprobar la navegación pegajosa (Sticky Navbar)
          </h3>
          <p style={{ color: '#666', lineHeight: '1.6' }}>
            La barra superior permanece fija en la pantalla con un suave efecto de desenfoque de fondo y sombra dinámica conforme te desplazas por la tienda.
          </p>
        </div>
      </section>
    </div>
  );
}
