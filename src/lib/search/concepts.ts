import type { BusinessCategory } from "@/lib/categories";

/**
 * Lo que la gente pide, dicho como se dice en Panamá, y qué servicios lo resuelven.
 *   · `say`: cómo lo pide una persona (texto sin tildes y con las faltas ya corregidas).
 *   · `is`: cómo se llama el servicio que lo hace. Sin `is`, vale toda la categoría.
 * Los más específicos van primero.
 */
export type Concept = {
  id: string;
  label: string;
  category: BusinessCategory;
  say: RegExp;
  is?: RegExp;
  /** Otro servicio que también puede resolverlo, pero no es el primero que uno pensaría */
  also?: RegExp;
  /** General: solo dice la categoría, así que cede ante uno específico */
  broad?: boolean;
};

const PET = "(?:perr\\w*|gat[oa]s?|gatit\\w*|mascotas?|cachorr\\w*|schnauzer|poodle|shih ?tzu|yorkie?s?|golden|husky|chihuahuas?|pug|bulldog|labrador|salchicha)";
const HEAVY = "(?:sofa|sillon\\w*|neveras?|refri\\w*|lavadoras?|secadoras?|camas?|colchon\\w*|muebles?|mesas?|comedor|escritorios?|cajas?|cosas|tele\\w*|estufas?|closets?|bicicletas?|piano|escombros)";
const FURNITURE = "(?:muebles?|camas?|closets?|mesas?|escritorios?|estantes?|repisas?|sillas?|libreros?|ikea|cunas?|gabinetes?|racks?|comedor)";

export const CONCEPTS: Concept[] = [
  // Mascotas antes que belleza y limpieza: «cortarle el pelo al perro», «bañar al gato»
  { id: "bano-mascota", label: "Baño y corte para mascotas", category: "mascotas", say: new RegExp(`grooming|peluqueria (?:canina|felina|(?:de|para) (?:perros|gatos|mascotas))|\\b(?:banar?\\w*|lavar\\w*|pelu\\w+|cort\\w+|recort\\w+|limpiar\\w*|arreglar\\w*)\\b.{0,28}\\b${PET}\\b|\\b${PET}\\b.{0,30}\\b(?:bano|banar\\w*|corte|cortar\\w*|pelo|unas|huele\\w*)\\b`), is: /bano|corte|grooming/ },
  { id: "paseo-mascota", label: "Paseo de perros", category: "mascotas", say: new RegExp(`\\bpase\\w+\\b.{0,24}\\b${PET}\\b|\\b${PET}\\b.{0,24}\\b(?:pase\\w+|caminar)\\b|\\bsa(?:car|que|quen)\\b.{0,14}\\b${PET}\\b|pasea ?perros`), is: /paseo/ },
  { id: "veterinario", label: "Veterinario", category: "mascotas", say: /veterinari\w*|vacunar?\b.{0,20}\b(?:perr|gat|mascota)/, is: /veterinari|vacuna|consulta/ },

  // Manda'os: mover, cargar, armar
  { id: "acarreo", label: "Acarreo y mudanza", category: "mandaos", say: new RegExp(`acarre\\w*|\\bmudar\\w*|\\bmudanzas?\\b(?<!(?:post ?|despues de la |despues de )mudanza)|\\bflete\\w*|pick ?up|\\bcamion\\w*|\\b(?:mover|muevan?|llevar\\w*|cargar\\w*|traslad\\w+|subir|bajar|transport\\w+|recoger|buscar|botar|traer)\\b.{0,30}\\b${HEAVY}\\b`), is: /acarreo|mudanza|pickup|flete/ },
  { id: "armado", label: "Armado de muebles", category: "mandaos", say: new RegExp(`\\b(?:arm(?:ar\\w*|ado|ador|en|e|a)|ensambl\\w+|montar)\\b.{0,30}\\b${FURNITURE}\\b|\\bikea\\b|\\b(?:colgar\\w*|instalar)\\b.{0,20}\\b(?:cuadros?|repisas?|cortinas?|tele\\w*|espejos?|estantes?)\\b`), is: /armado|armar|ensambl/, also: /ayudante/ },
  { id: "ayudante", label: "Ayudante por horas", category: "mandaos", say: /\bayudante\b|\bmandad\w*|\bmanda ?'?os?\b|\brecados?\b|\bencargos?\b|\btodero\b|\bhandyman\b|\bmano(?:s)? (?:extra|de obra)\b|\bque me ayuden?\b|\bayud\w+ (?:a|con|para) (?:mover|cargar|ordenar|organizar|la mudanza)/, is: /ayudante|por hora/ },

  // Hogar
  { id: "aire", label: "Aire acondicionado", category: "hogar", say: /\baires?\b(?! libre)|\ba ?\/ ?c\b|\bsplit\b|\bno (?:me )?enfria\b|\benfria poco\b|acondicionad\w+|\binverter\b/, is: /aire acondicionado|split/ },
  { id: "plomeria", label: "Plomería", category: "hogar", say: /plomer\w*|\bfugas?\b|\bgoter\w*|\bgote\w+|tuber\w+|\btubos?\b|inodoros?|sanitarios?|\btranque\b|\btapad[oa]\b|destap\w+|desagues?|lavamanos|fregador\w*|\bgrif\w+|\bpluma\b|calentador\w*|bomba de agua|\bducha\b|regadera|\bse (?:me )?bota (?:el )?agua\b/, is: /plomer/ },
  { id: "electricidad", label: "Electricidad", category: "hogar", say: /electric(?!ista de autos)\w*|tomacorrientes?|enchufes?|breakers?|corto ?circuito|\b(?:se (?:me )?fue|no (?:hay|tengo)) (?:la )?luz\b|lamparas?|luminarias?|interruptor\w*|abanicos? de techo|cableado|bombillos?/, is: /electric/ },
  { id: "pintura", label: "Pintura", category: "hogar", say: /\bpintor\w*|\bpintar (?:la|el|mi|una|un|las|los)\b(?! unas)|\bpintura\b/, is: /pint/ },
  { id: "cerrajeria", label: "Cerrajería", category: "hogar", say: /cerrajer\w*|cerradura\w*|llaves adentro|me quede afuera/, is: /cerraj/ },
  { id: "carpinteria", label: "Carpintería", category: "hogar", say: /carpinter\w*|ebanist\w*/, is: /carpint|ebanist/ },
  { id: "electrodomesticos", label: "Reparación de electrodomésticos", category: "hogar", say: /electrodomestic\w*|\b(?:repar\w+|arregl\w+|danad\w+|dano|romp\w+|malogr\w+|no (?:enciende|prende|lava|funciona))\b.{0,30}\b(?:lavadora|nevera|refri\w*|estufa|secadora|microondas)\b|\b(?:lavadora|nevera|refri\w*|estufa|secadora)\b.{0,30}\b(?:danad\w+|no (?:enciende|prende|lava|enfria|funciona))\b/, is: /electrodomestic|lavadora|nevera/ },
  { id: "hogar", label: "Hogar y reparaciones", category: "hogar", say: /\breparar\w*|\breparacion\w*|\btecnicos?\b|\barreglos? (?:de|en) (?:la )?casa\b|remodel\w+/, broad: true },

  // Limpieza
  { id: "limpieza-mudanza", label: "Limpieza después de mudanza u obra", category: "limpieza", say: /post ?-?(?:mudanza|construccion|obra)|despues de (?:la |una )?(?:mudanza|obra|remodelacion|construccion)|\bentreg\w+ (?:el )?(?:apartamento|apto|apartamentos)\b/, is: /post mudanza|post obra|construccion/ },
  { id: "limpieza-oficina", label: "Limpieza de oficina", category: "limpieza", say: /\blimpi\w+.{0,24}\b(?:oficinas?|local(?:es)?|consultorio|negocio)\b|\boficinas?\b.{0,20}\blimpi\w+/, is: /oficina/ },
  { id: "limpieza-profunda", label: "Limpieza profunda", category: "limpieza", say: /limpieza profunda|\blimpi\w+.{0,16}\b(?:a fondo|profund\w+)\b/, is: /profunda/ },
  { id: "limpieza", label: "Limpieza de casa", category: "limpieza", say: /\blimpi(?:ar\w*|eza|en|e|o|ador\w*)\b(?!.{0,8}\b(?:facial|cutis|de aire|del aire|dental)\b)|\baseo\b|asead\w+|domesticas?\b|\btrape\w+|\bbarrer\b|\bdesinfect\w+|\bdesorden\b|\bcasa sucia\b|\bapartamento sucio\b/, is: /limpieza de (?:apartamento|casa)|profunda/, also: /limpieza/ },

  // Bienestar
  { id: "masaje", label: "Masaje", category: "bienestar", say: /masaj\w*|contractur\w*|\bespalda\b|\bcuello\b|\brelaj\w+|\bestres\w*|\bspa\b|tejido profundo|piedras calientes|\bdesconectar\w*/, is: /masaje/ },
  { id: "facial", label: "Facial", category: "bienestar", say: /\bfacial\w*|\bcutis\b|\bespinillas?\b|\bacne\b|limpieza de cara/, is: /facial/ },
  { id: "yoga", label: "Yoga", category: "bienestar", say: /\byoga\b|medita\w+/, is: /yoga/ },
  { id: "pilates", label: "Pilates", category: "bienestar", say: /pilates|reformer/, is: /pilates/ },

  // Belleza
  { id: "unas", label: "Uñas", category: "belleza", say: /\bunas~|manicur\w*|pedicur\w*|gelish|semiperman\w*|acrilic\w*|esmalt\w*|\b(?:arregl\w+|hacer\w*|pint\w+|las|mis) unas\b|^unas(?: (?:en|hoy|manana|para|cerca|de gel|gel|acrilicas)\b|$)/, is: /manicur|pedicur|unas|esmalt/ },
  { id: "barba", label: "Barba", category: "belleza", say: /\bbarba\b|afeit\w+|\bbigote\b|\bnavaja\b/, is: /barba/ },
  { id: "corte", label: "Corte de cabello", category: "belleza", say: /\bcort(?:e|es|ar|arme|arse|arle)\b(?! de unas| circuito)|\brecort\w+|\bmotil\w+|peluquer\w*|barber\w*|degradad\w*|\bfade\b|\bpeinad\w*|\bcabello\b|\bpelo\b/, is: /corte|cabello|peinad/ },
  { id: "maquillaje", label: "Maquillaje", category: "belleza", say: /maquill\w+|makeup|pestanas?|\bcejas?\b/, is: /maquill|pestan|ceja/ },
  { id: "belleza", label: "Belleza", category: "belleza", say: /\bsalon(?: de belleza)?\b|\bbelleza\b|\bestetica\b/, broad: true },

  // Deportes
  { id: "padel", label: "Pádel", category: "deportes", say: /\bpadel\b|\bpaddle\b|\bpala\b/, is: /padel/ },
  { id: "futbol", label: "Cancha de fútbol", category: "deportes", say: /futbol\w*|\bfut\b|\bfut ?[57]\b|\bmejenga\b|\bpelotear\b|\bchutar\b|\bcascarita\b|\bjugar (?:bola|pelota)\b|\bgrama sintetica\b/, is: /futbol/ },
  { id: "tenis", label: "Tenis", category: "deportes", say: /\btenis\b|\btennis\b|pickleball/, is: /tenis|tennis|pickleball/ },
  { id: "yate", label: "Paseo en bote", category: "deportes", say: /\byates?\b|\blanchas?\b|\bbotes?\b|\bvelero\b/, is: /yate|bote|lancha|velero/ },
  { id: "deportes", label: "Canchas y espacios", category: "deportes", say: /\bcanchas?\b|\bdeportes?\b|\bjugar\b|\bpartid\w+\b|\bgimnasio\b|\bgym\b|\bejercicio\b/, broad: true },

  // Clases
  { id: "piano", label: "Clases de piano", category: "clases", say: /\bpiano\b|\bteclado\b/, is: /piano/ },
  { id: "guitarra", label: "Clases de guitarra", category: "clases", say: /\b(?:clases?|aprender|profesor\w*|tocar|lecciones)\b.{0,16}\b(?:guitarra|ukelele)\b|^guitarra$/, is: /guitarra/ },
  { id: "matematicas", label: "Tutoría de matemáticas", category: "clases", say: /matematic\w*|\bmate\b|\balgebra\b|\bcalculo\b|\bfisica\b|\bgeometria\b|\bfracciones\b|\bpaa\b|prueba de admision/, is: /matematic/ },
  { id: "ingles", label: "Inglés", category: "clases", say: /\bingles\b|\btoefl\b|\bielts\b|\bidiomas?\b/, is: /ingles|idioma/ },
  { id: "clases", label: "Clases y tutorías", category: "clases", say: /\bclases?\b|\btutor\w*|\bprofesor\w*|\btareas?\b|\brefuerzo\b|\bexamen\w*|\baprender\b|\bnotas\b|\bfracas\w+/, broad: true },

  // Talents
  { id: "foto", label: "Fotografía", category: "talents", say: /fotograf\w*|\bfotos?\b|\bretratos?\b|\bbook\b|\blinkedin\b|camarograf\w*|\bvideograf\w*/, is: /foto|retrato|cobertura/ },
  { id: "dj", label: "DJ", category: "talents", say: /\bdj\b|disc ?jockey|\bdiscoteca\b/, is: /\bdj\b/ },
  { id: "chef", label: "Chef a domicilio", category: "talents", say: /\bchef\b|\bcociner\w*|\bcocin(?:e|en|ar)\b|\bcatering\b|\bparrill\w*|\basado\b|\bbbq\b/, is: /chef|catering|parrill/ },
  { id: "bartender", label: "Bartender", category: "talents", say: /\bbartender\w*|cocteler\w*|\btragos\b/, is: /bartender|coctel/ },
  { id: "detailing", label: "Detailing de autos", category: "talents", say: /detailing|\b(?:lavar?|pulir|limpiar)\b.{0,14}\b(?:carros?|autos?)\b/, is: /detailing|pulid/ },
  { id: "musica", label: "Música en vivo", category: "talents", say: /\bmusic\w+|cantante\w*|\bduo\b|\bboleros?\b|\bserenatas?\b|mariachis?|violinista\w*|guitarrista\w*|\bsaxofon\w*|\bjazz\b|\bromantic\w+|\bpedir(?:le)? matrimonio\b|\baniversario\b|\bcantar?\w*\b.{0,14}\b(?:cumple|boda|misa)/, is: /acustico|recepcion|musica|duo/ },
  { id: "evento", label: "Talento para eventos", category: "talents", say: /\bfiestas?\b|\bcumple\w*|\bbodas?\b|\bmatrimonio\b|\bquince(?:ano|anera)?s?\b|\beventos?\b|baby ?shower|\bgraduacion\b|\bbrindis\b|\bcelebra\w*|\banimador\w*|\bfreelance\w*|\btalentos?\b/, broad: true },

  { id: "mascotas", label: "Mascotas", category: "mascotas", say: new RegExp(`\\b${PET}\\b`), broad: true },
  { id: "bienestar", label: "Bienestar", category: "bienestar", say: /\bbienestar\b|\bwellness\b|\bconsentir\w*/, broad: true },
];

/** Detalles que inclinan la balanza entre dos servicios parecidos del mismo negocio. */
export const HINTS: [RegExp, string][] = [
  [/perrit|gatit|cachorr|chihuahua|yorki|poodle|shih|\bpug\b|schnauzer|salchicha/, "pequeno"],
  [/golden|husky|labrador|bulldog|perrote/, "grande"],
  [/linkedin|perfil|curriculum|\bcv\b|\bbook\b/, "retrato"],
  [/cumple|boda|fiesta|quince|evento|graduacion/, "evento"],
  [/contractur|nudos?|deport/, "profundo"],
];

/** Palabras bien escritas: lo que no esté aquí se compara por sonido y por parecido para corregirlo. */
export const VOCABULARY = `acarreo acarreos acondicionado acondicionados aire aires algebra alguien antes apartamento apto armar armado arreglar arreglo
aseo ayudante ayuda ayuden banar bano barato barata barba barberia barbero barberos barrer belleza boda bodas bolero boleros bombillo breaker cabello caja cajas cama camion
cancha canchas cantante carpintero carpinteria carro casa casas celebrar cena cerradura cerrajero cerrajeria clase clases closet colchon colgar comedor contractura corte cortar cortarme cortarle
cuadro cuadros cuello cumpleanos cutis degradado desague destapar despues detailing domingo domestica ducha economico electricidad electricista electrico enchufe enfria enfriar bola escritorio espalda espejo
esmaltado estante estres estufa evento eventos examen facial fiesta fines fotografia fotografo fotos fregador fuga fugas futbol fuego gato gatos gotea gotera grifo guitarra guitarrista grooming
hacer hasta hogar hombre idioma ingles inodoro instalar jueves jugar lampara lavadora lavamanos limpiar limpieza limpien llave lunes luz manana mandado mandados manicure maquillaje martes masaje masajes mascota
mascotas matematica matematicas matrimonio miercoles mover mudanza mueble muebles mujer musica musico musicos necesito nevera noche oficina oficinas padel partido pasear paseo paseador pasado pedicure peinado pelo pelota peluqueria
peluquero perro perros perra perrito piano pickup pilates pintar pintor plomeria plomero profesor profesora profunda profundo proximo quiero quinceanos recortar recorte reformer refrigeradora relajante relajar relajarme reparar reparacion repisa retrato romantico
romantica sabado sala salon semana serenata sesion sofa split sucio sucia tapado tarde tareas techada techado techadas techo tecnico televisor temprano tenis tomacorriente toma tuberia tutor tutoria tutorias
unas urgente veterinario viernes yoga zona mediodia fin`
  .split(/\s+/)
  .filter(Boolean);

/** Palabras que no aportan a la búsqueda. */
export const STOPWORDS = new Set(
  `a al algo alguien algun alguna algunos an ando aqui asi buen buena bueno buenos busco buscando cerca chance como con cual cualquier cuando cuanto da dame de del desde donde dos el ella en encontrar es esa ese eso esta estan este esto estoy favor gente
ha hace hacer hacerme hay hola la las le les lo los mas me mi mio mis mucho muy necesito ni no nos o otra otro para pero persona personas pls por porfa porfavor pueda puede pueden puedo que quien quiero quisiera reserva reservar
se sea ser servicio si sin solo son su sus tambien te tener tengo tiene tipo todo un una uno unos unas urgente urge va vaya venga vengan venir ver voy y ya yo ir vamos domicilio panama ciudad mejor mejores rapido`
    .split(/\s+/),
);
