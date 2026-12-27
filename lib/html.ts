import sanitizar from 'sanitize-html'
import { protegerFormulas } from './mate'

/** Limpia el HTML que viene en el XML: deja el formato, quita scripts, eventos y estilos ajenos. */
export const limpiarHtml = (h: string) =>
  sanitizar(protegerFormulas(h), {
    allowedTags: ['p', 'br', 'div', 'span', 'b', 'strong', 'i', 'em', 'u', 's', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'img', 'audio', 'source', 'a'],
    allowedAttributes: {
      img: ['src', 'alt', 'width', 'height'], audio: ['src', 'controls'], source: ['src', 'type'],
      a: ['href', 'target', 'rel'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], '*': ['style'],
    },
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/], 'text-decoration': [/^(underline|line-through)$/], 'font-weight': [/^(bold|\d00)$/], 'font-style': [/^italic$/] } },
    allowedSchemes: ['https', 'http'],
    transformTags: { a: sanitizar.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }), audio: sanitizar.simpleTransform('audio', { controls: 'controls' }) },
  }).trim()

export const aTexto = (h: string) =>
  sanitizar(h.replace(/<(br|\/p|\/div|\/li|\/td)[^>]*>/gi, ' $&'), { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim() ||
  (h.includes('<img') ? '(imagen)' : h.includes('<audio') ? '(audio)' : '')
