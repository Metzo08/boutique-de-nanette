'use client';

import React, { useState } from 'react';
import { MapPin, Phone, MessageCircle, Truck, Clock, ExternalLink, Send } from 'lucide-react';
import { SiteShell } from '@/components/SiteShell';

const GOOGLE_MAPS_EMBED =
  'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3859.0218053047715!2d-17.459362024891607!3d14.711358985787987!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMTTCsDQyJzQwLjkiTiAxN8KwMjcnMjQuNCJX!5e0!3m2!1sfr!2ssn!4v1797266166853!5m2!1sfr!2ssn';

const GOOGLE_MAPS_DIRECTIONS = 'https://www.google.com/maps/search/?api=1&query=14.711358985787987,-17.459362024891607';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [service, setService] = useState<'commande' | 'conseil' | 'livraison'>('commande');
  const [message, setMessage] = useState('');

  const handleQuickWhatsapp = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone =
      service === 'commande'
        ? '221770148735'
        : service === 'conseil'
          ? '221775160467'
          : '221775399991';
    const text = `Bonjour Élégancy Ndiapaly (chez Nanette MBENGUE),\nJe suis ${name || 'une cliente'}.\nObjet : ${
      service === 'commande'
        ? 'Commande / Disponibilité'
        : service === 'conseil'
          ? 'Conseil / Essayage privé'
          : 'Livraison / Partenariat'
    }\n\n${message || 'Je souhaite obtenir des informations.'}`;
    window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <SiteShell>
      {/* En-tête Contact */}
      <section className="bg-obsidian text-ivory py-12 sm:py-16 px-4 border-b border-gold/25">
        <div className="max-w-7xl mx-auto space-y-2">
          <p className="text-[11px] uppercase tracking-[0.24em] text-gold font-semibold">Contact & Localisation</p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium">
            Élégancy Ndiapaly chez Nanette MBENGUE
          </h1>
          <p className="text-xs sm:text-sm text-ivory/75 max-w-2xl">
            Sicap Liberté 2, Villa n° 1529, Dakar, Sénégal (Coordonnées GPS : 14°42’40.9”N 17°27’24.4”W). Nos trois lignes directes sont à votre écoute.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 w-full space-y-10">
        {/* Les 3 numéros par service */}
        <div className="grid md:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl p-6 border-2 border-emerald-200 shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="text-[10px] uppercase tracking-widest text-emerald-700 font-bold">
              1. Commandes WhatsApp & Boutique
            </div>
            <a
              href="https://wa.me/221770148735"
              target="_blank"
              rel="noopener noreferrer"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-obsidian hover:text-emerald-700 block"
            >
              +221 77 014 87 35
            </a>
            <p className="text-xs text-anthracite/75 leading-relaxed">
              Ligne dédiée aux commandes WhatsApp, vérifications de tailles/coloris et paiements Wave / Orange Money.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-champagne shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-xl bg-obsidian text-gold flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <div className="text-[10px] uppercase tracking-widest text-gold-dark font-bold">
              2. Service Client & Essayage Privé
            </div>
            <a
              href="tel:+221775160467"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-obsidian hover:text-gold-dark block"
            >
              +221 77 516 04 67
            </a>
            <p className="text-xs text-anthracite/75 leading-relaxed">
              Rendez-vous essayage à la villa, conseils personnalisés sur nos tissus et voiles de cérémonie Dubaï.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-champagne shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-xl bg-champagne text-gold-dark flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div className="text-[10px] uppercase tracking-widest text-gold-dark font-bold">
              3. Livraisons Dakar & International
            </div>
            <a
              href="tel:+221775399991"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-obsidian hover:text-gold-dark block"
            >
              +221 77 539 99 91
            </a>
            <p className="text-xs text-anthracite/75 leading-relaxed">
              Suivi de livraison express à Dakar (24h), expéditions Europe / Amérique / Afrique et partenariats.
            </p>
          </div>
        </div>

        {/* Carte Google Maps exacte + Formulaire WhatsApp direct */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne shadow-md overflow-hidden flex flex-col min-h-[420px]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-champagne bg-ivory/80">
              <div className="flex items-center gap-2 text-xs font-semibold text-obsidian">
                <MapPin className="w-4 h-4 text-gold-dark" />
                <span>Sicap Liberté 2, Villa n° 1529 · 14°42’40.9”N 17°27’24.4”W</span>
              </div>
              <a
                href={GOOGLE_MAPS_DIRECTIONS}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-gold-dark hover:underline"
              >
                Ouvrir l’itinéraire GPS <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <iframe
              title="Localisation GPS précise Élégancy Ndiapaly chez Nanette MBENGUE"
              src={GOOGLE_MAPS_EMBED}
              className="w-full flex-1 min-h-[380px] border-0"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne shadow-md p-6 flex flex-col justify-between gap-6">
            <form onSubmit={handleQuickWhatsapp} className="space-y-4">
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-gold-dark font-bold">Message Express</p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-obsidian mt-1">
                  Écrire à la boutique sur WhatsApp
                </h2>
              </div>

              <div>
                <label className="text-xs font-semibold text-obsidian block mb-1">Votre nom</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Aminata Diallo"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-champagne text-xs sm:text-sm focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-obsidian block mb-1">Service souhaité</label>
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value as typeof service)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-champagne text-xs sm:text-sm focus:outline-none focus:border-gold"
                >
                  <option value="commande">Commandes WhatsApp (+221 77 014 87 35)</option>
                  <option value="conseil">Service Client & Essayage (+221 77 516 04 67)</option>
                  <option value="livraison">Livraisons & International (+221 77 539 99 91)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-obsidian block mb-1">Votre message</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Précisez l’article, la taille souhaitée ou votre question..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ivory border border-champagne text-xs sm:text-sm focus:outline-none focus:border-gold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-700 text-white text-xs uppercase tracking-[0.15em] font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors"
              >
                <Send className="w-4 h-4" /> Envoyer sur WhatsApp
              </button>
            </form>

            <div className="pt-4 border-t border-champagne flex items-center gap-3 text-xs text-anthracite/75">
              <Clock className="w-4 h-4 text-gold-dark shrink-0" />
              <span>Ouvert du lundi au samedi : 09h30 à 20h30 · Retrait gratuit à Sicap Liberté 2, Villa n° 1529.</span>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
