export type Lang = 'en' | 'pt';

/** Path in a given language: English has no prefix, Portuguese lives under /pt. */
export function lp(lang: Lang, path: string) {
  if (lang === 'en') return path;
  return path === '/' ? '/pt' : `/pt${path}`;
}
/** Same page in the other language. */
// pages whose address is translated (English path → Portuguese path, both without /pt)
const TRANSLATED: Record<string, string> = { '/owners': '/proprietarios' };
export function altPath(url: URL, to: Lang) {
  let p = url.pathname.replace(/^\/pt(?=\/|$)/, '') || '/';
  const enOf = Object.entries(TRANSLATED).find(([, ptp]) => ptp === p)?.[0];
  if (to === 'pt' && TRANSLATED[p]) p = TRANSLATED[p];
  if (to === 'en' && enOf) p = enOf;
  // translated prefixes: /apartments/<slug> ↔ /apartamentos/<slug>
  if (to === 'pt') p = p.replace(/^\/apartments(?=\/|$)/, '/apartamentos');
  if (to === 'en') p = p.replace(/^\/apartamentos(?=\/|$)/, '/apartments');
  return lp(to, p) + url.search;
}
export const langOf = (url: URL): Lang => (url.pathname === '/pt' || url.pathname.startsWith('/pt/') ? 'pt' : 'en');
export const locale = (lang: Lang) => (lang === 'pt' ? 'pt-PT' : 'en-GB');

const en = {
  foot_owners: 'For property owners', nav_how: 'How it works', nav_faq: 'FAQ', nav_contact: 'Contact', nav_find: 'Find a room', menu: 'Open menu', skip: 'Skip to content',
  meta_default: 'Rooms and studios in Lisbon for students and young professionals. Transparent prices, bills included, no service fees.',
  foot_about: 'Rooms and studios in Lisbon for students and young professionals. A Lisbon company, with transparent prices and no service fees.',
  foot_stay: 'Stay with us', foot_studios: 'Studios', foot_contact: 'Contact', foot_send: 'Send a message', foot_legal: 'Legal',
  terms: 'Terms', privacy: 'Privacy policy', cookies: 'Cookies', wa_label: 'Chat with us on WhatsApp', wa_hello: 'Hi Porta 85! I have a question about',
  // home
  home_title: 'Porta 85 · Rooms and studios in Lisbon',
  home_desc: 'Furnished rooms and studios in Lisbon for students and young professionals. Bills included, transparent prices, no service fees when you book with us directly.',
  home_eyebrow: 'Rooms & studios in Lisbon', home_h1a: 'Your home in Lisbon,', home_h1b: 'without the surprises.',
  home_lead: 'Furnished rooms and studios for students and young professionals. Bills included, clear prices from day one, and no service fees when you book with us.',
  move_in: 'Move in', move_out: 'Move out', type: 'Type', all_types: 'Rooms & studios', rooms: 'Rooms', studios: 'Studios',
  home_count: '{n} rooms and studios across Lisbon.',
  why_eyebrow: 'Why book directly', why_h2: 'Fair, clear and simple.',
  why1_t: 'No service fees', why1_p: "Booking platforms often add 5–20% on top of your rent. With us you pay the rent, the deposit and a one-off admin fee. That's it.",
  why2_t: 'The full price, upfront', why2_p: 'Pick your dates and see your contract dates and every payment before you send a request. No small print later.',
  why3_t: 'A real team in Lisbon', why3_p: "Porta 85 is a Lisbon company. We reply within 24 working hours and we're on WhatsApp.",
  inc_eyebrow: 'Included in every room', inc_h2: 'Move in with just your suitcase.',
  inc1_t: 'Bills up to €40/month', inc1_p: 'Water, electricity and gas', inc2_t: 'Fast internet', inc2_p: 'Unlimited, in every home',
  inc3_t: 'Weekly cleaning', inc3_p: 'Of all shared areas', inc4_t: 'Bed linen & towels', inc4_p: 'Ready on arrival',
  inc5_t: 'Desk & chair', inc5_p: 'In every room', inc6_t: 'Building fees', inc6_p: 'Already in the rent',
  feat_eyebrow: 'Available soon', feat_h2: 'Rooms you can book now', see_all: 'See all rooms',
  hiw_eyebrow: 'How it works', hiw_h2: 'From search to keys in four steps.', learn_more: 'Learn more',
  s1_t: 'Choose your room', s1_p: 'Filter by dates and budget, and see the full price for your stay.',
  s2_t: 'Send a request', s2_p: 'No account needed. It takes a minute.',
  s3_t: 'We confirm within 24h', s3_p: 'We answer your questions and confirm availability.',
  s4_t: 'Sign and move in', s4_p: 'Sign online, pay securely through our tenant portal, and pick up your keys.',
  year_h2: 'Studying here for the whole year?', year_p: 'Find a room from September to August and keep it during the summer.', year_btn: 'See rooms for the academic year',
  // search
  rooms_title: 'Find a room in Lisbon', rooms_desc: 'Search furnished rooms and studios in Lisbon by dates and budget. See the full price for your stay before you ask.',
  find_h1: 'Find a room', max_month: 'Max. per month', budget: 'Budget', budget_month: 'Price per month', apply: 'Apply', type_all: 'All', budget_from: 'From', budget_to: 'To', budget_any: 'Any price', any_budget: 'Any budget', up_to: 'Up to €{v}', private_bath: 'Private bathroom', search: 'Search',
  date_err: 'Your move-out date needs to be after your move-in date.',
  res_dates: '{n} options available from {a} to {b}. Prices are the average per month for your dates.',
  res_all: '{n} rooms and studios, sorted by availability. Add your dates to see the exact price for your stay.', res_all_sorted: '{n} rooms and studios. Add your dates to see the exact price for your stay.',
  no_match_h: 'No exact matches for these dates', no_match_p: 'Try other dates or a higher budget, or <a href="{contact}">send us a message</a>. We often have rooms that are not online yet.',
  near_h: 'Available shortly after your date', near_p: 'These become free within a month of your move-in date.',
  // card
  avail_now: 'Available now', avail_from: 'Available from {d}', studio: 'Studio', private_room: 'Private room', size: '{n} m²', balcony: 'Balcony',
  up_to_people: 'Up to {n} people', home_n: '{n}-bedroom home', from: 'from', avg: 'avg.', per_month_bills: '/ month · bills included',
  // unit
  crumbs_find: 'Find a room', fully_booked: 'Fully booked', about_room: 'About this room', about_studio: 'About this studio',
  f_type: 'Type', f_bath: 'Bathroom', f_private: 'Private', f_shared: 'Shared', f_size: 'Size', f_balcony: 'Balcony', yes: 'Yes', no: 'No',
  f_bed: 'Bed', f_light: 'Window', f_sleeps: 'Sleeps', one_person: '1 person', f_home: 'Home', bedrooms: '{n} bedrooms', bathrooms: '{n} bathrooms',
  f_living: 'Living room', f_elevator: 'Elevator',
  incl_h: 'Included in the rent', incl1: 'Water, electricity and gas up to €40/month', incl2: 'Unlimited internet', incl3: 'Weekly cleaning of shared areas',
  incl4: 'Bed linen and towels', incl5: 'Desk and chair', incl6: 'Building fees',
  bills_note: "If a home's utilities go over the included amount, the extra is split equally between the rooms of the home.",
  bills_note_studio: " For studios, it is split between the studios on the same floor.",
  prices12_h: 'Prices for the next 12 months', same_price: '{p} per month, every month.', pay_each: 'You pay the price of each month of your stay.',
  cycle_fortnightly: 'Contracts start on the 1st or the 16th and end on the 15th or the last day of the month.',
  cycle_monthly: 'Contracts run in full calendar months.', cycle_daily: 'Contracts follow your exact dates.',
  other_h: 'Other costs', other_dep: "<strong>Deposit:</strong> one month's rent, returned at the end of your stay.",
  other_fee: '<strong>Admin fee:</strong> a one-off fee per booking (from {fee}). Not charged again if you extend.',
  other_due: 'Deposit and admin fee are due by the day before check-in.', the_home: 'The home',
  sent_h: 'Request sent. Thank you!', sent_p: "We've emailed you a summary. We'll get back to you within 24 working hours.",
  your_stay: 'Your stay', people: 'People', see_price: 'See price for these dates',
  err_past: 'Please choose a move-in date from today onwards.', err_busy: 'This {k} is not free for these dates. The next possible move-in is {d}.',
  err_min: 'The minimum stay is {n} month(s).', k_room: 'room', k_studio: 'studio',
  contract: 'Contract', total_rent: 'Total rent', avg_month: 'Average per month', deposit_ref: 'Deposit (refundable)', admin_once: 'Admin fee (one-off)',
  due_note: 'Deposit and admin fee are due by the day before check-in. No service fees.',
  req_h: 'Request to book', name: 'Name', email: 'Email', tell_more: 'Tell us more', optional_help: '(optional, helps us reply faster)',
  whatsapp: 'Phone (WhatsApp)', optional: '(optional)', you_are: 'You are', choose: 'Choose…', a_student: 'A student', working: 'Working', other: 'Other',
  org: 'University or company', heard: 'How did you hear about us?', h_google: 'Google', h_social: 'Instagram / Facebook', h_friend: 'A friend',
  h_uni: 'University', h_platform: 'A booking platform', message: 'Message',
  consent_req: 'I agree that Porta 85 uses my details to reply to this request, as described in the <a href="{p}" target="_blank">privacy policy</a>.',
  send_req: 'Send request', free_note: 'Free and with no commitment. We reply within 24 working hours.',
  add_dates: 'Add your dates to see your contract dates and every payment before you send a request.',
  bed_single: 'Single bed', bed_double: 'Double bed', bed_queen: 'Queen bed', bed_king: 'King bed', bed_twin: 'Two single beds', bed_bunk: 'Bunk bed', bed_sofa: 'Sofa bed',
  win_street: 'Window to the street', win_courtyard: 'Window to an inner courtyard', win_interior: 'Window to an inner shaft', win_skylight: 'Skylight', win_balcony: 'Door to a balcony', win_none: 'No window',
  f_couples: 'Couples', house: 'House', house_rooms_n: '{n} rooms available', house_avail_from: 'Rooms available from {d}', house_price_from: 'Prices from {p}', house_see: 'See the house', house_see_rooms: 'See the {n} rooms', house_see_studios: 'See the {n} studios', house_studios_n: '{n} studios available', room_n: 'Room {n}', studio_n: 'Studio {n}', avail_from_long: 'Available from {d}', price_from_short: 'from {p}/month', price_avg_short: '{p}/month on average', view_houses: 'View by house', view_rooms: 'View by room', nb: 'Neighbourhood', sort: 'Sort', sort_rec: 'Recommended', sort_asc: 'Lowest price', sort_desc: 'Highest price', photo_room: 'Room', photo_common: 'Shared areas', house_common_h: 'Shared areas', house_rooms_h: 'Rooms in this house', student_switch: "I'm a student", student_perk: 'Students get {p}% off in {m}', student_note: 'Student discount: subject to a valid enrolment certificate, which we ask for before the contract.', student_offer: 'Students: {m} at {p}% off', photo_open: 'Open photo', photo_prev: 'Previous photo', photo_next: 'Next photo', photos_all: 'See all {n} photos', share: 'Share', share_h: 'Share this room', share_dates: 'The link keeps your dates ({a} – {b}) and the price for them.', close: 'Close', copy_link: 'Copy link', copied: 'Copied!', more_home: 'More in this home', check_price: 'Check price', per_month: '/ month',
  stay_semester: 'Semester', stay_academic_year: 'Academic year', stay_flex: 'Flexible stay',
  show_more: 'Show more ({n} left)', map_show: 'Show map', map_hide: 'Hide map', map_loading: 'Loading map…', location_h: 'Location', location_p: 'For the safety of the people who live here, we show the street and the area only. You get the exact address when your booking is confirmed.', offers_eyebrow: 'For students and professionals', offers_h: 'To study or work in Lisbon', offers_p: 'Students: pick a plan that follows the university calendar and we show you the rooms free for those dates. Professionals and digital nomads: flexible stays from 1 month.', pro_h: 'Professionals and digital nomads', pro_dates: 'From 1 month', pro_p: 'Flexible stays, a desk and unlimited internet in every room, and homes close to the metro.', pro_cta: 'See rooms', stats_homes: 'homes in Lisbon', stats_rooms: 'rooms', stats_years: 'years in Lisbon', stats_fees: 'No service fees', stats_fees_p: 'the price you see is the rent',
  offer_see: 'See rooms', offer_shortcut: 'Quick dates', offer_any: 'Any dates', duration: 'Duration', offer_applied: 'Plan applied', offer_res: '{n} rooms and studios free for the {o}, {a} to {b}.',
  months_n: '{n} months',
  // house
  in_home: 'Rooms in this home', across_floors: 'across {n} floors', living_room: 'living room', elevator: 'elevator', all_booked: 'Everything here is booked for now.', other_rooms: 'See other rooms',
  // how
  how_title: 'How it works', how_desc: 'How booking a room with Porta 85 works: choose, request, confirm, move in. Plus answers to common questions.',
  how_h1: 'Booking with Porta 85',
  h1_t: 'Choose your room', h1_p: "Search by dates and budget. On each room you'll see your contract dates and every payment for your stay, before you ask anything.",
  h2_t: 'Send a request', h2_p: "It's free and you don't need an account. Tell us a bit about you so we can reply faster.",
  h3_t: 'We confirm within 24 working hours', h3_p: 'We check availability, answer your questions, confirm the details by email or WhatsApp and send you the details for the first payment. You then have 24 hours to confirm your booking.',
  h4_t: 'Sign and pay through our tenant portal', h4_p: 'You sign your contract online and see your payment plan. Deposit and admin fee are due by the day before check-in. During your stay, you also pay your rent and ask for repairs in the portal.',
  h5_t: 'Move in', h5_p: 'Pick up your keys and settle in. Your room is ready, with bed linen and towels.',
  faq_h2: 'Questions people often ask', faq_more: 'Something else? <a href="{c}">Send us a message</a> or write to us on WhatsApp.',
  // contact
  contact_title: 'Contact', contact_desc: 'Talk to the Porta 85 team in Lisbon by email, WhatsApp or the contact form. We reply within 24 working hours.',
  contact_h1: "We're happy to help.", contact_lead: "We reply within 24 working hours. For a specific room, the quickest way is the request form on the room's page.",
  msg_sent_h: 'Message sent. Thank you!', msg_sent_p: "We'll get back to you soon.", consent_contact: 'I agree that Porta 85 uses my details to reply, as described in the <a href="{p}" target="_blank">privacy policy</a>.',
  send_msg: 'Send message',
  // api
  err_name_email: 'Please enter your name and a valid email.', err_consent: 'Please accept the privacy policy so we can reply.',
  err_gone: 'This room is no longer available. Please choose another one.', err_dates: 'Please choose your move-in and move-out dates.',
  err_taken: 'Sorry, these dates were just booked. Please pick other dates.', err_generic: 'Something went wrong. Please try again or write to us on WhatsApp.',
  // calendar
  cal_pick_in: 'Choose your move-in date', cal_pick_out: 'Now choose your move-out date', cal_clear: 'Clear', cal_done: 'Done', cal_busy: 'Booked', cal_select: 'Select dates',
  legal_updated: 'Last updated: December 2026.',
};
type Dict = typeof en;

const pt: Dict = {
  foot_owners: 'Para proprietários', nav_how: 'Como funciona', nav_faq: 'Perguntas', nav_contact: 'Contacto', nav_find: 'Encontrar quarto', menu: 'Abrir menu', skip: 'Saltar para o conteúdo',
  meta_default: 'Quartos e estúdios em Lisboa para estudantes e jovens profissionais. Preços transparentes, despesas incluídas, sem taxas de serviço.',
  foot_about: 'Quartos e estúdios em Lisboa para estudantes e jovens profissionais. Uma empresa de Lisboa, com preços transparentes e sem taxas de serviço.',
  foot_stay: 'Viver connosco', foot_studios: 'Estúdios', foot_contact: 'Contacto', foot_send: 'Enviar mensagem', foot_legal: 'Legal',
  terms: 'Termos', privacy: 'Política de privacidade', cookies: 'Cookies', wa_label: 'Fala connosco no WhatsApp', wa_hello: 'Olá Porta 85! Tenho uma pergunta sobre',
  home_title: 'Porta 85 · Quartos e estúdios em Lisboa',
  home_desc: 'Quartos e estúdios mobilados em Lisboa para estudantes e jovens profissionais. Despesas incluídas, preços transparentes e sem taxas de serviço ao reservar diretamente.',
  home_eyebrow: 'Quartos e estúdios em Lisboa', home_h1a: 'A tua casa em Lisboa,', home_h1b: 'sem surpresas.',
  home_lead: 'Quartos e estúdios mobilados para estudantes e jovens profissionais. Despesas incluídas, preços claros desde o primeiro dia e sem taxas de serviço quando reservas connosco.',
  move_in: 'Entrada', move_out: 'Saída', type: 'Tipo', all_types: 'Quartos e estúdios', rooms: 'Quartos', studios: 'Estúdios',
  home_count: '{n} quartos e estúdios em Lisboa.',
  why_eyebrow: 'Porquê reservar diretamente', why_h2: 'Justo, claro e simples.',
  why1_t: 'Sem taxas de serviço', why1_p: 'As plataformas de reserva costumam somar 5–20% à renda. Connosco pagas a renda, a caução e uma taxa administrativa única. Só isso.',
  why2_t: 'O preço total, à partida', why2_p: 'Escolhe as datas e vê as datas do contrato e todos os pagamentos antes de enviares um pedido. Sem letras pequenas.',
  why3_t: 'Uma equipa real em Lisboa', why3_p: 'A Porta 85 é uma empresa de Lisboa. Respondemos em 24 horas úteis e estamos no WhatsApp.',
  inc_eyebrow: 'Incluído em todos os quartos', inc_h2: 'Chega só com a mala.',
  inc1_t: 'Despesas até €40/mês', inc1_p: 'Água, luz e gás', inc2_t: 'Internet rápida', inc2_p: 'Ilimitada, em todas as casas',
  inc3_t: 'Limpeza semanal', inc3_p: 'De todas as zonas comuns', inc4_t: 'Roupa de cama e toalhas', inc4_p: 'Prontas à chegada',
  inc5_t: 'Secretária e cadeira', inc5_p: 'Em todos os quartos', inc6_t: 'Condomínio', inc6_p: 'Já incluído na renda',
  feat_eyebrow: 'Disponíveis em breve', feat_h2: 'Quartos que podes reservar já', see_all: 'Ver todos os quartos',
  hiw_eyebrow: 'Como funciona', hiw_h2: 'Da pesquisa às chaves em quatro passos.', learn_more: 'Saber mais',
  s1_t: 'Escolhe o teu quarto', s1_p: 'Filtra por datas e orçamento e vê o preço total da tua estadia.',
  s2_t: 'Envia um pedido', s2_p: 'Sem criar conta. Demora um minuto.',
  s3_t: 'Confirmamos em 24h', s3_p: 'Respondemos às tuas perguntas e confirmamos a disponibilidade.',
  s4_t: 'Assina e muda-te', s4_p: 'Assinas online, pagas em segurança no nosso portal de inquilinos e recebes as chaves.',
  year_h2: 'Vais estudar cá o ano inteiro?', year_p: 'Encontra um quarto de setembro a agosto e mantém-no durante o verão.', year_btn: 'Ver quartos para o ano letivo',
  rooms_title: 'Encontrar quarto em Lisboa', rooms_desc: 'Pesquisa quartos e estúdios mobilados em Lisboa por datas e orçamento. Vê o preço total da estadia antes de perguntares.',
  find_h1: 'Encontrar quarto', max_month: 'Máx. por mês', budget: 'Preços', budget_month: 'Preço por mês', apply: 'Aplicar', type_all: 'Todos', budget_from: 'De', budget_to: 'Até', budget_any: 'Qualquer preço', any_budget: 'Qualquer orçamento', up_to: 'Até €{v}', private_bath: 'Casa de banho privada', search: 'Pesquisar',
  date_err: 'A data de saída tem de ser depois da data de entrada.',
  res_dates: '{n} opções disponíveis de {a} a {b}. Os preços são a média mensal para as tuas datas.',
  res_all: '{n} quartos e estúdios, ordenados por disponibilidade. Indica as datas para veres o preço exato da tua estadia.', res_all_sorted: '{n} quartos e estúdios. Indica as datas para veres o preço exato da tua estadia.',
  no_match_h: 'Sem resultados exatos para estas datas', no_match_p: 'Experimenta outras datas ou um orçamento maior, ou <a href="{contact}">envia-nos uma mensagem</a>. Muitas vezes temos quartos que ainda não estão online.',
  near_h: 'Disponíveis pouco depois da tua data', near_p: 'Estes ficam livres até um mês depois da tua data de entrada.',
  avail_now: 'Disponível já', avail_from: 'Disponível a partir de {d}', studio: 'Estúdio', private_room: 'Quarto privado', size: '{n} m²', balcony: 'Varanda',
  up_to_people: 'Até {n} pessoas', home_n: 'Casa com {n} quartos', from: 'desde', avg: 'média', per_month_bills: '/ mês · despesas incluídas',
  crumbs_find: 'Encontrar quarto', fully_booked: 'Sem disponibilidade', about_room: 'Sobre este quarto', about_studio: 'Sobre este estúdio',
  f_type: 'Tipo', f_bath: 'Casa de banho', f_private: 'Privada', f_shared: 'Partilhada', f_size: 'Tamanho', f_balcony: 'Varanda', yes: 'Sim', no: 'Não',
  f_bed: 'Cama', f_light: 'Janela', f_sleeps: 'Capacidade', one_person: '1 pessoa', f_home: 'Casa', bedrooms: '{n} quartos', bathrooms: '{n} casas de banho',
  f_living: 'Sala de estar', f_elevator: 'Elevador',
  incl_h: 'Incluído na renda', incl1: 'Água, luz e gás até €40/mês', incl2: 'Internet ilimitada', incl3: 'Limpeza semanal das zonas comuns',
  incl4: 'Roupa de cama e toalhas', incl5: 'Secretária e cadeira', incl6: 'Condomínio',
  bills_note: 'Se as despesas da casa ultrapassarem o valor incluído, o excedente é dividido por igual entre os quartos da casa.',
  bills_note_studio: ' Nos estúdios, é dividido entre os estúdios do mesmo piso.',
  prices12_h: 'Preços para os próximos 12 meses', same_price: '{p} por mês, todos os meses.', pay_each: 'Pagas o preço de cada mês da tua estadia.',
  cycle_fortnightly: 'Os contratos começam no dia 1 ou 16 e terminam no dia 15 ou no último dia do mês.',
  cycle_monthly: 'Os contratos são por meses completos.', cycle_daily: 'Os contratos seguem as tuas datas exatas.',
  other_h: 'Outros custos', other_dep: '<strong>Caução:</strong> um mês de renda, devolvida no fim da estadia.',
  other_fee: '<strong>Taxa administrativa:</strong> pagamento único por reserva (desde {fee}). Não volta a ser cobrada se prolongares.',
  other_due: 'A caução e a taxa administrativa pagam-se até ao dia anterior ao check-in.', the_home: 'A casa',
  sent_h: 'Pedido enviado. Obrigado!', sent_p: 'Enviámos-te um resumo por email. Respondemos em 24 horas úteis.',
  your_stay: 'A tua estadia', people: 'Pessoas', see_price: 'Ver preço para estas datas',
  err_past: 'Escolhe uma data de entrada a partir de hoje.', err_busy: 'Este {k} não está livre nestas datas. A próxima entrada possível é a {d}.',
  err_min: 'A estadia mínima é de {n} mês(es).', k_room: 'quarto', k_studio: 'estúdio',
  contract: 'Contrato', total_rent: 'Total de renda', avg_month: 'Média por mês', deposit_ref: 'Caução (devolvida)', admin_once: 'Taxa administrativa (única)',
  due_note: 'A caução e a taxa administrativa pagam-se até ao dia anterior ao check-in. Sem taxas de serviço.',
  req_h: 'Pedir reserva', name: 'Nome', email: 'Email', tell_more: 'Conta-nos mais', optional_help: '(opcional, ajuda-nos a responder mais depressa)',
  whatsapp: 'Telemóvel (WhatsApp)', optional: '(opcional)', you_are: 'És', choose: 'Escolher…', a_student: 'Estudante', working: 'Trabalhador(a)', other: 'Outro',
  org: 'Universidade ou empresa', heard: 'Como nos conheceste?', h_google: 'Google', h_social: 'Instagram / Facebook', h_friend: 'Um amigo',
  h_uni: 'Universidade', h_platform: 'Uma plataforma de reservas', message: 'Mensagem',
  consent_req: 'Aceito que a Porta 85 use os meus dados para responder a este pedido, conforme a <a href="{p}" target="_blank">política de privacidade</a>.',
  send_req: 'Enviar pedido', free_note: 'Gratuito e sem compromisso. Respondemos em 24 horas úteis.',
  add_dates: 'Indica as datas para veres as datas do contrato e todos os pagamentos antes de enviares o pedido.',
  bed_single: 'Cama de solteiro', bed_double: 'Cama de casal', bed_queen: 'Cama queen', bed_king: 'Cama king', bed_twin: 'Duas camas de solteiro', bed_bunk: 'Beliche', bed_sofa: 'Sofá-cama',
  win_street: 'Janela para a rua', win_courtyard: 'Janela para pátio interior', win_interior: 'Janela para saguão', win_skylight: 'Claraboia', win_balcony: 'Porta para varanda', win_none: 'Sem janela',
  f_couples: 'Casais', house: 'Casa', house_rooms_n: '{n} quartos disponíveis', house_avail_from: 'Quartos disponíveis a partir de {d}', house_price_from: 'Preços a partir de {p}', house_see: 'Ver a casa', house_see_rooms: 'Ver os {n} quartos', house_see_studios: 'Ver os {n} estúdios', house_studios_n: '{n} estúdios disponíveis', room_n: 'Quarto {n}', studio_n: 'Estúdio {n}', avail_from_long: 'Disponível a partir de {d}', price_from_short: 'desde {p}/mês', price_avg_short: 'média de {p}/mês', view_houses: 'Ver por casa', view_rooms: 'Ver por quarto', nb: 'Bairro', sort: 'Ordenar', sort_rec: 'Recomendado', sort_asc: 'Preço mais baixo', sort_desc: 'Preço mais alto', photo_room: 'Quarto', photo_common: 'Zonas comuns', house_common_h: 'Zonas comuns', house_rooms_h: 'Quartos desta casa', student_switch: 'Sou estudante', student_perk: 'Estudantes têm {p}% de desconto em {m}', student_note: 'Desconto de estudante: sujeito a certificado de matrícula válido, que pedimos antes do contrato.', student_offer: 'Estudantes: {m} com {p}% de desconto', photo_open: 'Abrir foto', photo_prev: 'Foto anterior', photo_next: 'Foto seguinte', photos_all: 'Ver as {n} fotos', share: 'Partilhar', share_h: 'Partilhar este quarto', share_dates: 'O link inclui as tuas datas ({a} – {b}) e o preço para elas.', close: 'Fechar', copy_link: 'Copiar link', copied: 'Copiado!', more_home: 'Mais nesta casa', check_price: 'Ver preço', per_month: '/ mês',
  stay_semester: 'Semestre', stay_academic_year: 'Ano letivo', stay_flex: 'Estadia flexível',
  show_more: 'Mostrar mais ({n} por ver)', map_show: 'Ver mapa', map_hide: 'Esconder mapa', map_loading: 'A carregar o mapa…', location_h: 'Localização', location_p: 'Por segurança de quem lá vive, mostramos só a rua e a zona. A morada exata é enviada quando a reserva é confirmada.', offers_eyebrow: 'Para estudantes e profissionais', offers_h: 'Para estudar ou trabalhar em Lisboa', offers_p: 'Estudantes: escolhe um plano ao ritmo das universidades e mostramos-te os quartos livres para essas datas. Profissionais e nómadas digitais: estadias flexíveis a partir de 1 mês.', pro_h: 'Profissionais e nómadas digitais', pro_dates: 'A partir de 1 mês', pro_p: 'Estadias flexíveis, secretária e internet ilimitada em todos os quartos, e casas perto do metro.', pro_cta: 'Ver quartos', stats_homes: 'casas em Lisboa', stats_rooms: 'quartos', stats_years: 'anos em Lisboa', stats_fees: 'Sem taxas de serviço', stats_fees_p: 'o preço que vês é a renda',
  offer_see: 'Ver quartos', offer_shortcut: 'Datas rápidas', offer_any: 'Outras datas', duration: 'Duração', offer_applied: 'Plano aplicado', offer_res: '{n} quartos e estúdios livres para o {o}, de {a} a {b}.',
  months_n: '{n} meses',
  in_home: 'Quartos nesta casa', across_floors: 'em {n} pisos', living_room: 'sala de estar', elevator: 'elevador', all_booked: 'Está tudo reservado por agora.', other_rooms: 'Ver outros quartos',
  how_title: 'Como funciona', how_desc: 'Como funciona reservar um quarto na Porta 85: escolher, pedir, confirmar, mudar. E respostas às perguntas mais comuns.',
  how_h1: 'Reservar com a Porta 85',
  h1_t: 'Escolhe o teu quarto', h1_p: 'Pesquisa por datas e orçamento. Em cada quarto vês as datas do contrato e todos os pagamentos da tua estadia, antes de perguntares o que quer que seja.',
  h2_t: 'Envia um pedido', h2_p: 'É gratuito e não precisas de criar conta. Conta-nos um pouco sobre ti para respondermos mais depressa.',
  h3_t: 'Confirmamos em 24 horas úteis', h3_p: 'Verificamos a disponibilidade, respondemos às tuas perguntas, confirmamos os detalhes por email ou WhatsApp e enviamos os dados para o primeiro pagamento. Depois tens 24 horas para confirmar a tua reserva.',
  h4_t: 'Assinas e pagas no portal de inquilinos', h4_p: 'Assinas o contrato online e vês o teu plano de pagamentos. A caução e a taxa administrativa pagam-se até ao dia anterior ao check-in. Durante a estadia, é também no portal que pagas a renda e pedes reparações.',
  h5_t: 'Muda-te', h5_p: 'Recebes as chaves e instalas-te. O quarto está pronto, com roupa de cama e toalhas.',
  faq_h2: 'Perguntas frequentes', faq_more: 'Outra dúvida? <a href="{c}">Envia-nos uma mensagem</a> ou escreve-nos no WhatsApp.',
  contact_title: 'Contacto', contact_desc: 'Fala com a equipa da Porta 85 em Lisboa por email, WhatsApp ou formulário. Respondemos em 24 horas úteis.',
  contact_h1: 'Estamos aqui para ajudar.', contact_lead: 'Respondemos em 24 horas úteis. Para um quarto específico, o mais rápido é o formulário de pedido na página do quarto.',
  msg_sent_h: 'Mensagem enviada. Obrigado!', msg_sent_p: 'Respondemos em breve.', consent_contact: 'Aceito que a Porta 85 use os meus dados para responder, conforme a <a href="{p}" target="_blank">política de privacidade</a>.',
  send_msg: 'Enviar mensagem',
  err_name_email: 'Indica o teu nome e um email válido.', err_consent: 'Aceita a política de privacidade para podermos responder.',
  err_gone: 'Este quarto já não está disponível. Escolhe outro, por favor.', err_dates: 'Escolhe as datas de entrada e de saída.',
  err_taken: 'Lamentamos, estas datas acabaram de ser reservadas. Escolhe outras datas.', err_generic: 'Algo correu mal. Tenta de novo ou escreve-nos no WhatsApp.',
  cal_pick_in: 'Escolhe a data de entrada', cal_pick_out: 'Agora escolhe a data de saída', cal_clear: 'Limpar', cal_done: 'Feito', cal_busy: 'Reservado', cal_select: 'Escolher datas',
  legal_updated: 'Última atualização: dezembro de 2026.',
};

const dicts: Record<Lang, Dict> = { en, pt };
export type Key = keyof Dict;
export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}) {
  let s = dicts[lang][key] ?? en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Light translation of Vivin's English titles to Portuguese ("Double bedroom in Saldanha" → "Quarto duplo em Saldanha"). */
export function ptTitle(title: string): string {
  const rules: [RegExp, string][] = [
    // clean-ups first: marketing tails that make no sense on the website
    [/,?\s*(professionals?|students?)\s+(only|welcome)(,\s*(professionals?|students?)\s+(only|welcome))*\s*$/i, ''], [/\s+for rent\b/gi, ''],
    // longer phrases before single words (otherwise "bedroom" is translated inside "3-bedroom apartment")
    [/\bin a shared (\d+)-bedroom apartment\b/gi, 'num apartamento partilhado com $1 quartos'], [/\bin a (\d+)-bedroom apartment\b/gi, 'num apartamento com $1 quartos'],
    [/\b(\d+)-bedroom apartment\b/gi, 'apartamento com $1 quartos'], [/\bshared apartment\b/gi, 'apartamento partilhado'],
    [/\bsingle interior bedroom\b/gi, 'Quarto individual interior'], [/\bdouble interior bedroom\b/gi, 'Quarto duplo interior'], [/\bdouble bedroom\b/gi, 'Quarto duplo'], [/\bsingle bedroom\b/gi, 'Quarto individual'], [/\btwin bedroom\b/gi, 'Quarto twin'],
    [/\binterior bedroom\b/gi, 'quarto interior'], [/\bprivate room\b/gi, 'Quarto privado'], [/\bbedroom\b/gi, 'quarto'], [/\broom\b/gi, 'quarto'],
    [/\bmodern studio\b/gi, 'Estúdio moderno'], [/\bstudio\b/gi, 'Estúdio'],
    [/\bwith private bathroom and balcony\b/gi, 'com casa de banho privada e varanda'], [/\bwith private bathroom\b/gi, 'com casa de banho privada'],
    [/\bwith private balcony\b/gi, 'com varanda privada'], [/\bwith balcony\b/gi, 'com varanda'], [/\bwith terrace\b/gi, 'com terraço'], [/\bensuite\b/gi, 'com casa de banho privada'],
    [/\bapartment\b/gi, 'apartamento'],
    [/\bluminous\b/gi, 'luminoso'], [/\bbright\b/gi, 'luminoso'], [/\bspac?eous\b/gi, 'espaçoso'], [/\bcosy\b|\bcozy\b/gi, 'acolhedor'], [/\blarge\b/gi, 'grande'],
    [/\bco[mn]fortable\b/gi, 'confortável'], [/\bsunny\b/gi, 'soalheiro'], [/\bgreate?\b/gi, 'ótimo'], [/\blovely\b/gi, 'acolhedor'], [/\bmodern\b/gi, 'moderno'],
    [/\bclose to\b/gi, 'perto de'], [/\bnext to\b/gi, 'perto do'], [/\bnear\b/gi, 'perto de'], [/\bon Avenida\b/g, 'na Avenida'], [/\bon Rua\b/g, 'na Rua'],
    [/\bin a\b/gi, 'num'], [/\bin\b/g, 'em'], [/\band\b/g, 'e'], [/\bLisbon\b/g, 'Lisboa'],
  ];
  let s = title;
  for (const [re, rep] of rules) s = s.replace(re, rep);
  // Portuguese puts the adjective after the noun: "Luminoso quarto duplo" → "Quarto duplo luminoso"
  s = s.replace(/^(luminoso|espaçoso|acolhedor|grande|confortável|soalheiro|ótimo|moderno)( (?:e )?(luminoso|espaçoso|acolhedor|soalheiro|confortável))? (quarto duplo interior|quarto individual interior|quarto duplo|quarto individual|quarto privado|quarto interior|quarto|estúdio)/i,
    (_, adj, _x, adj2, n) => `${n[0].toUpperCase()}${n.slice(1).toLowerCase()} ${adj.toLowerCase()}${adj2 ? ' e ' + adj2.toLowerCase() : ''}`);
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\s{2,}/g, ' ').trim();
}

export const BED_CODES = ['single', 'double', 'queen', 'king', 'twin', 'bunk', 'sofa'] as const;
export const WINDOW_CODES = ['street', 'courtyard', 'interior', 'skylight', 'balcony', 'none'] as const;
/** Translate a bed / window code; free text written before the codes existed is shown as it is. */
export function bedLabel(lang: Lang, v: string | null | undefined) { return v ? ((BED_CODES as readonly string[]).includes(v) ? t(lang, `bed_${v}` as any) : v) : null; }
export function windowLabel(lang: Lang, v: string | null | undefined) { return v ? ((WINDOW_CODES as readonly string[]).includes(v) ? t(lang, `win_${v}` as any) : v) : null; }

const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "fevereiro 2027" / "February 2027"; short: "fev. 27" / "Feb 27" (Intl gives "02/2027" for pt-PT on some runtimes). */
export function monthLabel(lang: Lang, iso: string, short = false) {
  const y = iso.slice(0, 4), m = Number(iso.slice(5, 7)) - 1;
  const name = (lang === 'pt' ? MONTHS_PT : MONTHS_EN)[m];
  if (!short) return `${lang === 'pt' ? name.charAt(0).toUpperCase() + name.slice(1) : name} ${y}`;
  const ab = lang === 'pt' ? name.slice(0, 3) + '.' : name.slice(0, 3);
  return `${ab} ${y.slice(2)}`;
}
