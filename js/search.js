(function (root) {
  'use strict';

  const minskDate = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Minsk', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function today(now = new Date()) {
    return minskDate.format(now);
  }

  function validDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const date = new Date(iso);
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso);
  }

  function addDays(iso, n) {
    if (!validDate(iso) || !Number.isInteger(n)) throw new RangeError('Некорректная дата или число дней');
    const date = new Date(iso);
    date.setUTCDate(date.getUTCDate() + n);
    return date.toISOString().slice(0, 10);
  }

  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  function validWindow({ start, end }) {
    return typeof start === 'string' && typeof end === 'string' &&
      clock.test(start) && (end === '24:00' || clock.test(end)) && start < end;
  }

  function find(drivers, query) {
    if (!query || !validDate(query.date) || !validWindow(query)) return [];
    const { from, to, category, vehicle, experience = 0, verified, date, start, end } = query;
    const preferred = driver => Boolean(to && driver.routes.includes(to));

    return drivers.filter(driver =>
      driver.city === from && driver.categories.includes(category) &&
      driver.vehicles.includes(vehicle) && driver.years >= experience &&
      (!verified || driver.verified) &&
      driver.availability.some(slot => slot.date === date && validWindow(slot) &&
        slot.start <= start && end <= slot.end) &&
      !driver.busy.some(slot => slot.date === date &&
        (!validWindow(slot) || (slot.start < end && start < slot.end)))
    ).sort((a, b) =>
      Number(preferred(b)) - Number(preferred(a)) ||
      Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id)
    );
  }

  function createDemo(now = new Date()) {
    const current = today(now);
    const tomorrow = addDays(current, 1);
    const later = addDays(tomorrow, 1);
    const slot = (date, start = '00:00', end = '24:00') => ({ date, start, end });
    function profile(id, name, years, minutesAgo, overrides = {}) {
      return {
        id, name, years, city: 'Минск', categories: ['CE'],
        vehicles: ['Тягач с полуприцепом'], verified: true, routes: ['Брест'],
        availability: [slot(tomorrow)], busy: [],
        updatedAt: new Date(now.getTime() - minutesAgo * 60000).toISOString(),
        ...overrides
      };
    }

    const drivers = [
      profile('alexey', 'Алексей К.', 7, 15, {
        categories: ['C', 'CE'],
        availability: [slot(tomorrow, '06:00', '20:00'), slot(later, '08:00', '18:00')]
      }),
      profile('roman', 'Роман С.', 5, 5, {
        routes: ['Гомель'], availability: [slot(tomorrow), slot(later)]
      }),
      profile('andrey', 'Андрей П.', 9, 40, {
        categories: ['C'], vehicles: ['Грузовой фургон']
      }),
      profile('pavel', 'Павел Т.', 2, 25),
      profile('denis', 'Денис М.', 11, 10, {
        availability: [slot(current), slot(tomorrow), slot(later)],
        busy: [slot(tomorrow, '10:00', '13:00')]
      }),
      profile('ilya', 'Илья Р.', 4, 30, { city: 'Гродно' }),
      profile('viktor', 'Виктор Л.', 8, 35, { verified: false }),
      profile('maxim', 'Максим Б.', 6, 20, {
        city: 'Брест', categories: ['C', 'CE'], routes: ['Минск']
      })
    ];
    return { today: current, tomorrow, drivers };
  }

  root.DriverSearch = { today, addDays, createDemo, find };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.DriverSearch;
})(globalThis);
