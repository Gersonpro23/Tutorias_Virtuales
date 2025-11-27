export const formatDateTimePeru = (date: string | Date): string => {
  if (!date) return 'N/A';

  try {
    return new Date(date).toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      hour12: true,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};

export const formatDatePeru = (date: string | Date): string => {
  if (!date) return 'N/A';

  try {
    return new Date(date).toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};

export const formatDateLongPeru = (date: string | Date): string => {
  if (!date) return 'N/A';

  try {
    return new Date(date).toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};

export const formatDateShortPeru = (date: string | Date): string => {
  if (!date) return 'N/A';

  try {
    return new Date(date).toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};

export const formatTimePeru = (time: string): string => {
  if (!time) return 'N/A';

  try {
    const today = new Date().toISOString().split('T')[0];
    const dateTime = `${today}T${time}`;

    return new Date(dateTime).toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima',
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (error) {
    console.error('Error formatting time:', error);
    return time;
  }
};

export const formatDateTimeWithHourPeru = (date: string | Date, time?: string): string => {
  if (!date) return 'N/A';

  try {
    const dateStr = new Date(date).toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    if (time) {
      return `${dateStr} - ${time}`;
    }

    return dateStr;
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};
