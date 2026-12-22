import type { CatalogBusiness } from "@/lib/catalog-types";
import type { BusinessCategory } from "@/lib/categories";

/** Los 18 negocios de demostración, tal como están en la base (se generó a partir de la semilla). */
type Row = [key: string, name: string, zone: string, category: BusinessCategory, amenities: string[], description: string, open: number, close: number, sunday: boolean, services: [name: string, price: number, minutes: number][]];

const ROWS: Row[] = [
  ["talents-2", "Dúo Marea", "Casco Antiguo", "talents", ["Música en vivo", "Bodas y eventos", "Equipo de sonido propio"], "Dúo de voz y guitarra para bodas, cenas y eventos privados. Repertorio de boleros, pop latino y jazz suave, con su propio equipo de sonido.", 960, 1380, true, [["Set acústico de 1 hora", 120, 60], ["Recepción de 2 horas", 220, 120]]],
  ["talents-1", "Lente Norte Fotografía", "Bella Vista", "talents", ["Retrato", "Eventos", "Entrega en 5 días"], "Fotografía de retrato y de eventos. Sesiones en estudio o en exteriores, con entrega de las fotos editadas en cinco días.", 540, 1080, false, [["Sesión de retrato", 90, 60], ["Cobertura de evento, por hora", 70, 60]]],
  ["mandaos-1", "Pickup Norte", "El Cangrejo", "mandaos", ["Acarreos", "Dos personas", "Correas y mantas"], "Acarreos con pickup dentro de la ciudad: un mueble, una nevera o una mudanza pequeña. Van dos personas y llevan correas y mantas.", 420, 1140, true, [["Acarreo con pickup", 35, 60], ["Mudanza pequeña", 95, 180]]],
  ["mandaos-2", "Manos Listas", "Obarrio", "mandaos", ["Armado de muebles", "Por horas", "Trae herramientas"], "Ayudante por horas para armar muebles, colgar cuadros o mover cosas dentro de la casa. Llega con sus herramientas.", 480, 1080, false, [["Armado de muebles", 28, 90], ["Ayudante por hora", 12, 60]]],
  ["belleza-1", "Barbería Aldaba", "San Francisco", "belleza", ["Corte", "Barba", "Estacionamiento"], "Barbería de cuatro sillas en San Francisco. Cortes clásicos y degradados, arreglo de barba con navaja y toalla caliente.", 600, 1200, true, [["Corte de cabello", 14, 30], ["Corte y barba", 20, 45], ["Arreglo de barba", 9, 30]]],
  ["belleza-2", "Estudio Nácar", "Costa del Este", "belleza", ["Manicure", "Pedicure", "Esmaltado en gel"], "Estudio de uñas con cabinas individuales. Manicure y pedicure con material esterilizado y esmaltado en gel de larga duración.", 540, 1140, false, [["Manicure", 18, 45], ["Pedicure", 22, 60], ["Manicure en gel", 28, 60]]],
  ["bienestar-1", "Spa Bruma", "Punta Pacífica", "bienestar", ["Masajes", "Faciales", "Cabinas privadas"], "Spa de día con cabinas privadas. Masajes relajantes y de tejido profundo, y faciales con productos sin fragancia.", 600, 1200, true, [["Masaje relajante", 55, 60], ["Masaje de tejido profundo", 65, 60], ["Facial", 48, 45]]],
  ["bienestar-2", "Sala Loto", "Clayton", "bienestar", ["Yoga", "Pilates reformer", "Grupos pequeños"], "Sala de yoga y pilates en Clayton, con grupos de hasta ocho personas y clases para principiantes cada día.", 360, 1200, true, [["Clase de yoga", 12, 60], ["Pilates reformer", 20, 60]]],
  ["hogar-1", "Taller Plomada", "Albrook", "hogar", ["Plomería", "Electricidad", "Garantía de 30 días"], "Plomería y electricidad para casas y apartamentos: fugas, grifería, tomacorrientes y lámparas. Trabajo con garantía de 30 días.", 480, 1020, false, [["Visita de plomería", 35, 60], ["Instalación eléctrica menor", 40, 60]]],
  ["hogar-2", "Clima Sereno", "Marbella", "hogar", ["Aire acondicionado", "Mantenimiento", "Diagnóstico"], "Mantenimiento y reparación de aires acondicionados tipo split. Limpieza completa, carga de gas y diagnóstico de fallas.", 480, 1080, false, [["Diagnóstico de aire acondicionado", 25, 45], ["Mantenimiento de aire acondicionado", 45, 60]]],
  ["limpieza-1", "Brillo Franco", "Condado del Rey", "limpieza", ["Apartamentos", "Limpieza profunda", "Productos incluidos"], "Limpieza de apartamentos y casas con productos y equipo incluidos. Servicio por visita, sin contrato.", 420, 1020, false, [["Limpieza de apartamento", 45, 180], ["Limpieza profunda", 80, 240]]],
  ["limpieza-2", "Casa Nítida", "Costa del Este", "limpieza", ["Oficinas", "Post mudanza", "Equipo de dos personas"], "Limpieza de oficinas y de viviendas después de una mudanza u obra, con un equipo de dos personas por visita.", 420, 1080, false, [["Limpieza de oficina", 50, 120], ["Limpieza post mudanza", 95, 240]]],
  ["deportes-1", "Cancha La Doce", "Juan Díaz", "deportes", ["Fútbol 5", "Fútbol 7", "Grama sintética", "Iluminación nocturna"], "Canchas de fútbol 5 y fútbol 7 en grama sintética, con iluminación para jugar de noche, vestidores y estacionamiento.", 900, 1380, true, [["Fútbol 5", 50, 60], ["Fútbol 7", 90, 60]]],
  ["deportes-2", "Pádel Mirador", "Santa María", "deportes", ["Pádel", "Canchas techadas", "Alquiler de palas"], "Cuatro canchas de pádel techadas con pared de cristal. Alquiler de palas y bolas en recepción.", 360, 1320, true, [["Cancha de pádel, 1 hora", 32, 60], ["Cancha de pádel, 90 minutos", 44, 90]]],
  ["clases-1", "Academia Teclas", "El Dorado", "clases", ["Piano", "Guitarra", "Clases individuales"], "Clases individuales de piano y guitarra para niños y adultos, desde cero o para retomar el instrumento.", 780, 1200, false, [["Clase de piano", 25, 60], ["Clase de guitarra", 22, 60]]],
  ["clases-2", "Tutorías Faro", "Bella Vista", "clases", ["Matemáticas", "Inglés", "Presencial o en línea"], "Tutorías de matemáticas e inglés para estudiantes de primaria y secundaria, presenciales o en línea.", 840, 1200, false, [["Tutoría de matemáticas", 18, 60], ["Inglés conversacional", 20, 60]]],
  ["mascotas-1", "Peluquería Huella", "San Francisco", "mascotas", ["Baño y corte", "Perros y gatos", "Corte de uñas"], "Peluquería para perros y gatos: baño, corte, limpieza de oídos y corte de uñas, con secado sin jaula.", 540, 1080, false, [["Baño y corte, perro pequeño", 25, 60], ["Baño y corte, perro grande", 38, 90]]],
  ["mascotas-2", "Paseos Colita", "Clayton", "mascotas", ["Paseos", "Grupos pequeños", "Fotos del paseo"], "Paseos para perros en grupos de hasta cuatro, por las áreas verdes de Clayton. Te envían fotos al terminar.", 360, 1080, true, [["Paseo de 30 minutos", 8, 30], ["Paseo de 1 hora", 14, 60]]],
];

export const DEMO: CatalogBusiness[] = ROWS.map(([key, name, zone, category, amenities, description, open, close, sunday, services]) => ({
  id: key,
  name,
  zone,
  category,
  cover: null,
  amenities,
  description,
  phone: null,
  maps: null,
  policy: null,
  owned: false,
  featured: false,
  listedOnly: false,
  demo: true,
  recent: 0,
  createdAt: null,
  services: services.map(([service, price, minutes], index) => ({
    id: `${key}/${index + 1}`,
    name: service,
    price,
    minutes,
    roofed: false,
    week: Array.from({ length: 7 }, (_, day) => (day === 0 && !sunday ? null : [open, close] as [number, number])),
  })),
}));
