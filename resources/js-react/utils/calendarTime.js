export function localDateValue(date) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date, amount) {
    const day = new Date(`${date}T12:00:00`);
    day.setDate(day.getDate() + amount);
    return localDateValue(day);
}

export function dateTimeInZone(timestamp, timezone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(timestamp * 1000));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}

export function timestampInZone(date, time, timezone) {
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const desired = Date.UTC(year, month - 1, day, hour, minute);
    let timestamp = Math.floor(desired / 1000);
    for (let attempt = 0; attempt < 4; attempt += 1) {
        const local = dateTimeInZone(timestamp, timezone);
        const [localYear, localMonth, localDay] = local.date.split('-').map(Number);
        const [localHour, localMinute] = local.time.split(':').map(Number);
        const difference = desired - Date.UTC(localYear, localMonth - 1, localDay, localHour, localMinute);
        if (difference === 0) return timestamp;
        timestamp += Math.round(difference / 1000);
    }
    throw new Error('That local time does not exist because of a daylight-saving transition.');
}

export function minuteTime(minute) {
    return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export function minuteTimestamp(day, minute, timezone) {
    return minute === 1440
        ? timestampInZone(addDays(day, 1), '00:00', timezone)
        : timestampInZone(day, minuteTime(minute), timezone);
}

export function eventTimestamp(value) {
    return Date.parse(`${value.replace(' ', 'T')}Z`) / 1000;
}

export function shiftEvent(event, minuteOffset, timezone) {
    const originalStart = eventTimestamp(event.start_at);
    const local = dateTimeInZone(originalStart, timezone);
    const [hour, minute] = local.time.split(':').map(Number);
    const minutes = hour * 60 + minute + minuteOffset;
    const day = addDays(local.date, Math.floor(minutes / 1440));
    const start = minuteTimestamp(day, ((minutes % 1440) + 1440) % 1440, timezone)
        + ((originalStart % 60) + 60) % 60;
    return { start, end: start + eventTimestamp(event.end_at) - originalStart };
}

export function mergeIntervals(intervals) {
    const merged = [];
    [...intervals].sort((left, right) => left.start - right.start).forEach(({ start, end }) => {
        const last = merged[merged.length - 1];
        if (last && start <= last.end) last.end = Math.max(last.end, end);
        else merged.push({ start, end });
    });
    return merged;
}

export function daySegments(events, day, timezone) {
    const from = timestampInZone(day, '00:00', timezone);
    const to = timestampInZone(addDays(day, 1), '00:00', timezone);
    const minute = (timestamp) => {
        const [hour, minutes] = dateTimeInZone(timestamp, timezone).time.split(':').map(Number);
        return hour * 60 + minutes;
    };
    return events.flatMap((event) => {
        const start = Math.max(from, eventTimestamp(event.start_at));
        const end = Math.min(to, eventTimestamp(event.end_at));
        if (start >= end) return [];
        const startMinute = start === from ? 0 : minute(start);
        const endMinute = end === to ? 1440 : minute(end);
        return [{
            ...event, start, end, startMinute,
            endMinute: endMinute > startMinute ? endMinute : Math.min(1440, startMinute + (end - start) / 60),
        }];
    });
}

export function layoutEvents(events) {
    const result = [];
    let group = [];
    let groupEnd = -1;
    const finish = () => {
        const lanes = [];
        group.forEach((event) => {
            let lane = lanes.findIndex((end) => end <= event.startMinute);
            if (lane === -1) lane = lanes.length;
            lanes[lane] = event.endMinute;
            event.lane = lane;
        });
        group.forEach((event) => result.push({ ...event, lanes: lanes.length }));
        group = [];
    };
    [...events].sort((left, right) => left.startMinute - right.startMinute || right.endMinute - left.endMinute)
        .forEach((event) => {
            if (event.startMinute >= groupEnd) finish();
            group.push({ ...event });
            groupEnd = Math.max(groupEnd, event.endMinute);
        });
    finish();
    return result;
}
