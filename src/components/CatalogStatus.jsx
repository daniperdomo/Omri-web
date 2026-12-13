import React from 'react';

export function CatalogStatus({ title, description, action }) {
  return (
    <main className="catalog-page-wrapper">
      <section className="catalog-content-section">
        <div className="catalog-container">
          <div className="catalog-empty-state">
            <h3 className="empty-title">{title}</h3>
            {description && <p className="empty-desc">{description}</p>}
            {action}
          </div>
        </div>
      </section>
    </main>
  );
}
