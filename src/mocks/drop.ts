import type { DropConfig } from '../lib/types'

/** Fotos Unsplash de roupa (estáveis por id) para visualização da demo */
const fashion = (photoId: string, w = 900, h = 1100) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${w}&h=${h}&q=80`

export const dropConfig: DropConfig = {
  brandName: 'Brechó ao Vivo',
  tagline: 'Uma peça por vez. Aperte QUERO — a primeira leva.',
  nextDropLabel: '12/08',
  whatsappGroupUrl: 'https://wa.me/',
  countdownMs: 5 * 60 * 1000,
  readingMs: 30 * 1000,
  claimMs: 30 * 1000,
  pieces: [
    {
      id: 'p1',
      name: 'Jaqueta de couro preta',
      price: 129.9,
      size: 'M',
      measurements: ['Busto 96 cm', 'Comprimento 55 cm', 'Manga 58 cm'],
      notes: 'Couro sintético, zíper e forro ok.',
      images: [
        {
          id: 'p1a',
          src: fashion('photo-1551028719-00167b16eac5'),
          alt: 'Jaqueta de couro frente',
        },
        {
          id: 'p1b',
          src: fashion('photo-1521223890158-f9f7c3d90eac'),
          alt: 'Jaqueta detalhe',
        },
      ],
    },
    {
      id: 'p2',
      name: 'Vestido midi floral',
      price: 89.9,
      size: 'P/M',
      measurements: ['Busto 88 cm', 'Cintura 70 cm', 'Comprimento 115 cm'],
      notes: 'Mangas bufantes, tecido leve.',
      images: [
        {
          id: 'p2a',
          src: fashion('photo-1572804013309-59a88b7e92f1'),
          alt: 'Vestido midi floral',
        },
        {
          id: 'p2b',
          src: fashion('photo-1515372039744-b8f02a3ae446'),
          alt: 'Vestido floral detalhe',
        },
        {
          id: 'p2c',
          src: fashion('photo-1496747611176-843222e1e57c'),
          alt: 'Vestido floral costas',
        },
      ],
    },
    {
      id: 'p3',
      name: 'Blusa de linho',
      price: 45,
      size: 'P',
      measurements: ['Busto 86 cm', 'Comprimento 58 cm', 'Manga 42 cm'],
      notes: 'Linho cru, leve amassado natural.',
      images: [
        {
          id: 'p3a',
          src: fashion('photo-1434389677669-e08b4cac3105'),
          alt: 'Blusa de linho',
        },
      ],
    },
    {
      id: 'p4',
      name: 'Calça jeans vintage',
      price: 69.9,
      size: '38',
      measurements: ['Cintura 74 cm', 'Quadril 98 cm', 'Comprimento 98 cm'],
      images: [
        {
          id: 'p4a',
          src: fashion('photo-1541099649105-f69ad21f3246'),
          alt: 'Calça jeans',
        },
        {
          id: 'p4b',
          src: fashion('photo-1582418702059-97ebaf0c3b8e'),
          alt: 'Jeans detalhe',
        },
      ],
    },
    {
      id: 'p5',
      name: 'Saia plissada',
      price: 55,
      size: 'M',
      measurements: ['Cintura 72 cm', 'Comprimento 62 cm'],
      images: [
        {
          id: 'p5a',
          src: fashion('photo-1583491472930-4d1d4d40f6c0'),
          alt: 'Saia plissada',
        },
      ],
    },
    {
      id: 'p6',
      name: 'Camisa listrada oversized',
      price: 39.9,
      size: 'G',
      measurements: ['Busto 108 cm', 'Comprimento 72 cm', 'Manga 62 cm'],
      notes: 'Botões originais.',
      images: [
        {
          id: 'p6a',
          src: fashion('photo-1596755094514-f87e34085b2c'),
          alt: 'Camisa listrada',
        },
      ],
    },
  ],
}
