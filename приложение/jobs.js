(function (root) {
  'use strict';

  const search = typeof module !== 'undefined' && module.exports
    ? require('../js/search.js') : root.DriverSearch;
  const cities = ['Минск', 'Брест', 'Гродно', 'Гомель', 'Могилёв', 'Витебск'];
  const kinds = ['Срочная замена', 'Разовый рейс', 'Постоянная работа'];
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Minsk', hourCycle: 'h23', hour: '2-digit', minute: '2-digit'
  });
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  function slot(date, start, end) {
    search.addDays(date, 0);
    if (typeof start !== 'string' || typeof end !== 'string' || !time.test(start) ||
        (!time.test(end) && end !== '24:00') || start >= end) {
      throw new Error('Проверь время начала и окончания');
    }
    return { date, start, end };
  }

  function reply(message, status) {
    if (typeof message !== 'string' || message.length > 240) throw new Error('Сообщение — до 240 символов');
    return { driverId: 'maxim', status, message };
  }

  function validate(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Проверь заявку');
    const { from, to, date, start, end, category, vehicle, experience, verified, kind, comment } = input;
    if (!kinds.includes(kind)) throw new Error('Выбери тип заявки');
    if (!cities.includes(from)) throw new Error('Выбери город');
    if (kind === 'Постоянная работа') {
      if (to !== '' || start !== '' || end !== '') throw new Error('Убери пункт назначения и часы');
      search.addDays(date, 0);
    } else {
      if (!cities.includes(to) || from === to) throw new Error('Выбери два разных города');
      slot(date, start, end);
    }
    if (!['C', 'CE'].includes(category) || !['Тягач с полуприцепом', 'Грузовой фургон'].includes(vehicle)) {
      throw new Error('Выбери категорию и транспорт');
    }
    if (!Number.isInteger(experience) || experience < 0 || typeof verified !== 'boolean') {
      throw new Error('Проверь стаж и требование проверки');
    }
    if (typeof comment !== 'string' || comment.length > 240) throw new Error('Комментарий — до 240 символов');
    return { from, to, date, start, end, category, vehicle, experience, verified, kind, comment };
  }

  function started({ date, start }, at) {
    const today = search.today(at);
    return date < today || (date === today && (start === '' || start <= clock.format(at)));
  }

  function createJobs(now = () => new Date(), snapshot = null) {
    function current() {
      const at = typeof now === 'function' && now();
      if (!(at instanceof Date) || !Number.isFinite(at.getTime())) throw new Error('Проверь текущее время');
      return at;
    }

    const { drivers, tomorrow } = search.createDemo(current());
    // Keep the employer's demo directory intact; the active profile has an extra day.
    const maxim = drivers.find(d => d.id === 'maxim');
    const driver = { ...maxim, availability: [...maxim.availability, slot(search.addDays(tomorrow, 1), '00:00', '24:00')] };
    const own = r => r.driverId === 'maxim';
    const base = {
      from: 'Минск', to: 'Брест', date: tomorrow, start: '08:00', end: '16:00',
      category: 'CE', vehicle: 'Тягач с полуприцепом', experience: 3, verified: true,
      kind: 'Разовый рейс', comment: ''
    };
    const jobs = [
      { id: '1', status: 'open', query: { ...base, kind: 'Срочная замена' }, responses: [
        { driverId: 'alexey', status: 'new', message: 'Готов выехать в 08:00. Маршрут знаю.' },
        { driverId: 'roman', status: 'new', message: 'Завтра свободен. Где погрузка?' }
      ] },
      { id: '2', status: 'open', query: { ...base, from: 'Брест', to: 'Минск',
        date: search.addDays(tomorrow, 1), start: '09:00', end: '17:00' }, responses: [] },
      { id: '3', status: 'draft', query: { ...base, to: 'Гродно', date: search.addDays(tomorrow, 2),
        category: 'C', vehicle: 'Грузовой фургон' }, responses: [] },
      { id: '4', status: 'archived', query: { ...base, from: 'Гродно', to: 'Минск',
        date: search.addDays(tomorrow, -2) }, responses: [] }
    ];

    // Validate the entire snapshot before replacing any of the demo records.
    if (snapshot !== null) {
      const bad = () => { throw new Error('Не удалось восстановить заявки'); };
      if (snapshot?.version !== 1 || !Array.isArray(snapshot.jobs) || snapshot.jobs.length < jobs.length) bad();
      if ('driver' in snapshot) {
        const profile = snapshot.driver;
        if (!cities.includes(profile?.city) || !Array.isArray(profile.availability)) bad();
        driver.city = maxim.city = profile.city;
        driver.availability = maxim.availability = Array.from(profile.availability, s => slot(s.date, s.start, s.end));
        if (new Set(driver.availability.map(s => s.date)).size !== driver.availability.length) bad();
      }
      const seen = new Set();
      const restored = Array.from(snapshot.jobs, ({ id, status, query, responses }) => {
        if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id) || Number(id) > snapshot.jobs.length || seen.has(id)) bad();
        seen.add(id);
        if (!['draft', 'open', 'filled', 'archived'].includes(status) || !Array.isArray(responses)) bad();
        const seed = id === '1' ? jobs[0].responses : [];
        if (responses.length > seed.length + 1 || (responses.length && status === 'draft')) bad();
        const replies = seed.map((r, i) => {
          const item = responses[i];
          if (item?.driverId !== r.driverId || !['new', 'declined', 'selected', 'expired'].includes(item.status)) bad();
          return { ...r, status: item.status };
        });
        const clean = validate(query);
        if (responses.length > seed.length) {
          const item = responses[seed.length];
          if (!own(item) || !['new', 'declined', 'selected', 'confirmed', 'expired'].includes(item.status)) bad();
          const response = reply(item.message, item.status);
          if ('declinedBy' in item) {
            if (item.declinedBy !== 'driver' || item.status !== 'declined') bad();
            response.declinedBy = 'driver';
          }
          replies.push(response);
          // Availability may have changed since applying, even after confirmation.
          if (requirements(clean)) bad();
          if (item.status === 'confirmed') reserve(clean);
        }
        const expired = replies.filter(r => r.status === 'expired').length;
        if (expired && (expired !== 1 || status !== 'archived' || !started(clean, current()))) bad();
        if (replies.filter(r => ['selected', 'confirmed'].includes(r.status)).length !== Number(status === 'filled') ||
            ((status === 'filled' || expired) && replies.some(r => r.status === 'new'))) bad();
        return { id, status, query: clean, responses: replies };
      });
      jobs.splice(0, jobs.length, ...restored);
      expire();
    }

    function byId(id) {
      const job = jobs.find(item => item.id === id);
      if (!job) throw new Error('Заявка не найдена');
      return job;
    }

    function write(input, id, status) {
      expire();
      const draft = id === undefined ? null : byId(id);
      if (draft && draft.status !== 'draft') throw new Error('Изменить можно только черновик');
      const query = validate(input);
      if (status === 'open' && started(query, current())) throw new Error('Выбери начало в будущем');
      if (draft) return Object.assign(draft, { query, status });
      const job = { id: String(jobs.length + 1), status, query, responses: [] };
      jobs.unshift(job);
      return job;
    }

    function save(query, id) { return write(query, id, 'draft'); }
    function publish(query, id) { return write(query, id, 'open'); }

    function archive(id) {
      expire();
      const job = byId(id);
      if (job.status !== 'open' && job.status !== 'draft') throw new Error('Заявку нельзя архивировать');
      job.status = 'archived';
      return job;
    }

    function decide(id, driverId, status) {
      expire();
      const job = byId(id);
      if (job.status !== 'open') throw new Error('Заявка больше не активна');
      if (status !== 'selected' && status !== 'declined') throw new Error('Неизвестное действие');
      const response = job.responses.find(item => item.driverId === driverId);
      if (!response || response.status !== 'new') throw new Error('Нет нового отклика');
      if (own(response) && status === 'selected') check(job.query);
      response.status = status;
      if (status === 'selected') {
        job.status = 'filled';
        for (const other of job.responses) if (other !== response) other.status = 'declined';
      }
      return job;
    }

    function requirements(q) {
      if (q.verified && !driver.verified) return 'Нужен проверенный профиль';
      if (driver.years < q.experience) return 'Недостаточно стажа';
      if (!driver.categories.includes(q.category)) return 'Не подходит категория';
      if (!driver.vehicles.includes(q.vehicle)) return 'Не подходит транспорт';
      return '';
    }

    function overlaps(q) {
      return driver.busy.some(s => s.date === q.date && s.start < q.end && q.start < s.end);
    }

    function reserve({ date, start, end }) {
      if (!start) return;
      const interval = slot(date, start, end);
      if (overlaps(interval)) throw new Error('Это время уже занято');
      driver.busy.push(interval);
    }

    function mismatch(q) {
      const reason = requirements(q);
      if (reason || !q.start) return reason;
      if (overlaps(q)) return 'Это время уже занято';
      if (!driver.availability.some(s => s.date === q.date && s.start <= q.start && q.end <= s.end)) {
        return 'Укажи свободное время на весь рейс';
      }
      return '';
    }

    function check(query) {
      const reason = mismatch(query);
      if (reason) throw new Error(reason);
    }

    function eligibility(id) {
      const { query } = byId(id);
      const reason = mismatch(query);
      return { reason, scheduleConflict: Boolean(reason && query.start && !requirements(query)) };
    }

    function problem(id) {
      expire();
      const job = byId(id);
      if (job.status !== 'open') return 'Заявка больше не активна';
      if (job.responses.some(own)) return 'Ты уже откликался';
      return mismatch(job.query);
    }

    function apply(id, message = '') {
      const reason = problem(id);
      if (reason) throw new Error(reason);
      const job = byId(id);
      job.responses.push(reply(message, 'new'));
      return job;
    }

    function withdraw(id) {
      expire();
      const job = byId(id);
      const index = job.responses.findIndex(own);
      if (job.status !== 'open' || job.responses[index]?.status !== 'new') throw new Error('Нет нового отклика');
      job.responses.splice(index, 1);
      return job;
    }

    function answer(id, yes) {
      expire();
      const job = byId(id);
      const response = job.responses.find(own);
      if (typeof yes !== 'boolean' || job.status !== 'filled' || response?.status !== 'selected' ||
          started(job.query, current())) throw new Error('Нельзя ответить на эту заявку');
      if (yes) {
        check(job.query);
        reserve(job.query);
        response.status = 'confirmed';
      } else {
        response.status = 'declined';
        response.declinedBy = 'driver';
        job.status = 'open';
      }
      return job;
    }

    function setCity(city) {
      expire();
      if (!cities.includes(city)) throw new Error('Выбери город');
      driver.city = maxim.city = city;
      return driver;
    }

    function setSlot(date, start, end) {
      expire();
      if (search.addDays(date, 0) < search.today(current())) throw new Error('Выбери сегодняшнюю или будущую дату');
      const next = start === null && end === null ? null : slot(date, start, end);
      driver.availability = maxim.availability = driver.availability.filter(s => s.date !== date);
      if (next) driver.availability.push(next);
      return driver;
    }

    function exportState() {
      expire();
      const { city, availability } = driver;
      return structuredClone({ version: 1, jobs, driver: { city, availability } });
    }

    function expire() {
      const at = current();
      for (const job of jobs) {
        if (job.status !== 'open' && job.status !== 'filled') continue;
        if (!started(job.query, at)) continue;
        if (job.status === 'filled') {
          const waiting = job.responses.find(r => r.status === 'selected');
          if (!waiting) continue; // Confirmed work is not automatically completed.
          waiting.status = 'expired';
        }
        job.status = 'archived';
      }
    }

    return { jobs, drivers, tomorrow, save, publish, archive, decide, expire,
      driver, problem, eligibility, apply, withdraw, answer, setSlot, setCity, snapshot: exportState };
  }

  root.createJobs = createJobs;
  if (typeof module !== 'undefined' && module.exports) module.exports = createJobs;
})(globalThis);
