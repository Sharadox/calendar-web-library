import type { IcsSkipReason } from "@sharadox/calendar-web-library/ics-parse/type";
import type {
  CalendarCountText,
  CalendarLocale,
  CalendarText,
} from "@sharadox/calendar-web-library/calendar-words/type";

/**
 * Every word of the calendar's screens, in American English and European Portuguese: Title Case for titles, labels
 * and buttons (Portuguese with its small words in lowercase), sentences for the rest. Nothing here names a company.
 *
 * @example
 * say(CALENDAR_WORDS.toolbar.today, "pt"); // "Hoje"
 */
export const CALENDAR_WORDS = {
  common: {
    save: { en: "Save", pt: "Guardar" },
    cancel: { en: "Cancel", pt: "Cancelar" },
    close: { en: "Close", pt: "Fechar" },
    delete: { en: "Delete", pt: "Eliminar" },
    remove: { en: "Remove", pt: "Remover" },
    add: { en: "Add", pt: "Adicionar" },
    done: { en: "Done", pt: "Concluir" },
    saving: { en: "Saving…", pt: "A guardar…" },
    saved: { en: "Saved.", pt: "Guardado." },
    deleted: { en: "Deleted.", pt: "Eliminado." },
    failed: { en: "That didn't work. Please try again.", pt: "Não resultou. Tente novamente." },
    /** The account system's refusals (`FolderApiError`'s `refusal`), each said plainly: `failureWords`. */
    refused: {
      prohibition: {
        en: "Your account is banned, so it can only read.",
        pt: "A sua conta está banida, por isso só pode ler.",
      },
      authorization: {
        en: "This Access isn't allowed to do that.",
        pt: "Este Acesso não tem permissão para fazer isso.",
      },
      authentication: {
        en: "Sign in again to confirm it's you.",
        pt: "Inicie sessão novamente para confirmar que é você.",
      },
      closed: {
        en: "Calendar isn't open to this account yet.",
        pt: "O Calendário ainda não está aberto a esta conta.",
      },
    },
    allDay: { en: "All Day", pt: "Todo o Dia" },
    copy: { en: "Copy", pt: "Copiar" },
    copied: { en: "Copied", pt: "Copiado" },
  },
  toolbar: {
    label: { en: "Calendar Period", pt: "Período do Calendário" },
    today: { en: "Today", pt: "Hoje" },
    previous: { en: "Previous", pt: "Anterior" },
    next: { en: "Next", pt: "Seguinte" },
    views: { en: "View", pt: "Vista" },
    month: { en: "Month", pt: "Mês" },
    week: { en: "Week", pt: "Semana" },
    day: { en: "Day", pt: "Dia" },
    agenda: { en: "Agenda", pt: "Agenda" },
    create: { en: "Create Event", pt: "Criar Evento" },
  },
  month: {
    more: { en: (count: number) => `+${count} More`, pt: (count: number) => `Mais ${count}` } as CalendarCountText,
  },
  time: {
    allDayRow: { en: "All-Day Events", pt: "Eventos de Todo o Dia" },
    now: { en: "Now", pt: "Agora" },
    slot: {
      en: (day: string, hour: string) => `${day}, ${hour}. Press Enter or Space to create an hour-long event.`,
      pt: (day: string, hour: string) => `${day}, ${hour}. Prima Enter ou Espaço para criar um evento de uma hora.`,
    },
  },
  agenda: {
    label: { en: "Coming Events", pt: "Próximos Eventos" },
    empty: { en: "No Events Coming", pt: "Sem Eventos Próximos" },
    emptyDescription: {
      en: "Nothing is planned in these days. Events you create or import will show here.",
      pt: "Não há nada marcado nestes dias. Os eventos que criar ou importar aparecem aqui.",
    },
    repeats: { en: "Repeats", pt: "Repete-se" },
  },
  protection: {
    notEncryptedReason: {
      en: "Event times stay readable so we can send your reminders.",
      pt: "As horas dos eventos ficam legíveis para lhe podermos enviar os lembretes.",
    },
    reminderReason: {
      en: "Reminder emails show only the time, never the event.",
      pt: "Os emails de lembrete mostram só a hora, nunca o evento.",
    },
    calendarReason: {
      en: "The server knows which calendar an event is in, never the calendar's name.",
      pt: "O servidor sabe em que calendário está um evento, nunca o nome do calendário.",
    },
  },
  editor: {
    createTitle: { en: "Create Event", pt: "Criar Evento" },
    editTitle: { en: "Edit Event", pt: "Editar Evento" },
    what: { en: "What", pt: "O Quê" },
    whatDescription: {
      en: "What the event is, where it happens and who comes.",
      pt: "O que é o evento, onde acontece e quem vem.",
    },
    when: { en: "When", pt: "Quando" },
    whenDescription: {
      en: "When it happens, how often, and when we remind you.",
      pt: "Quando acontece, com que frequência, e quando o lembramos.",
    },
    title: { en: "Title", pt: "Título" },
    allDay: { en: "All Day", pt: "Todo o Dia" },
    starts: { en: "Starts", pt: "Começa" },
    ends: { en: "Ends", pt: "Termina" },
    startTime: { en: "Start Time", pt: "Hora de Início" },
    endTime: { en: "End Time", pt: "Hora de Fim" },
    chooseDate: { en: "Choose a Date", pt: "Escolher uma Data" },
    previousMonth: { en: "Previous Month", pt: "Mês Anterior" },
    nextMonth: { en: "Next Month", pt: "Mês Seguinte" },
    dateMissing: { en: "Choose a date and a time.", pt: "Escolha uma data e uma hora." },
    endBeforeStart: { en: "The end must come after the start.", pt: "O fim tem de vir depois do início." },
    timeZone: { en: "Time Zone", pt: "Fuso Horário" },
    timeZoneSearch: { en: "Find a Time Zone", pt: "Procurar um Fuso Horário" },
    timeZoneNone: { en: "No time zone has that name.", pt: "Nenhum fuso horário tem esse nome." },
    repeat: { en: "Repeat", pt: "Repetir" },
    repeatNone: { en: "Does Not Repeat", pt: "Não Se Repete" },
    repeatDaily: { en: "Daily", pt: "Todos os Dias" },
    repeatWeekly: {
      en: (weekday: string) => `Weekly on ${weekday}`,
      pt: (weekday: string) => `Semanalmente à ${weekday}`,
    },
    repeatMonthly: { en: (day: number) => `Monthly on Day ${day}`, pt: (day: number) => `Mensalmente no Dia ${day}` },
    repeatYearly: { en: (date: string) => `Yearly on ${date}`, pt: (date: string) => `Anualmente a ${date}` },
    repeatWeekdays: { en: "Every Weekday (Monday to Friday)", pt: "Todos os Dias Úteis (Segunda a Sexta)" },
    repeatCustom: { en: "Custom", pt: "Personalizado" },
    repeatKept: { en: "As It Was Imported", pt: "Como Foi Importado" },
    repeatEvery: { en: "Repeat Every", pt: "Repetir a Cada" },
    repeatUnit: { en: "Unit", pt: "Unidade" },
    unitDay: { en: "Days", pt: "Dias" },
    unitWeek: { en: "Weeks", pt: "Semanas" },
    unitMonth: { en: "Months", pt: "Meses" },
    unitYear: { en: "Years", pt: "Anos" },
    repeatOn: { en: "Repeat On", pt: "Repetir à" },
    repeatDaysRequired: { en: "Choose at least one day.", pt: "Escolha pelo menos um dia." },
    decrease: { en: "Fewer", pt: "Menos" },
    increase: { en: "More", pt: "Mais" },
    reminders: { en: "Reminders", pt: "Lembretes" },
    reminder: { en: "Reminder", pt: "Lembrete" },
    reminderAdd: { en: "Add Reminder", pt: "Adicionar Lembrete" },
    reminderRemove: { en: "Remove Reminder", pt: "Remover Lembrete" },
    reminderAtStart: { en: "At the Start", pt: "No Início" },
    reminderMinutes: {
      en: (count: number) => `${count} Minutes Before`,
      pt: (count: number) => `${count} Minutos Antes`,
    },
    reminderHours: {
      en: (count: number) => (count === 1 ? "1 Hour Before" : `${count} Hours Before`),
      pt: (count: number) => (count === 1 ? "1 Hora Antes" : `${count} Horas Antes`),
    },
    reminderDays: {
      en: (count: number) => (count === 1 ? "1 Day Before" : `${count} Days Before`),
      pt: (count: number) => (count === 1 ? "1 Dia Antes" : `${count} Dias Antes`),
    },
    reminderWeeks: {
      en: (count: number) => (count === 1 ? "1 Week Before" : `${count} Weeks Before`),
      pt: (count: number) => (count === 1 ? "1 Semana Antes" : `${count} Semanas Antes`),
    },
    remindersNone: { en: "No reminders.", pt: "Sem lembretes." },
    place: { en: "Place", pt: "Local" },
    notes: { en: "Notes", pt: "Notas" },
    guests: { en: "Guests", pt: "Convidados" },
    guestEmail: { en: "Guest's Email", pt: "Email do Convidado" },
    guestAdd: { en: "Add Guest", pt: "Adicionar Convidado" },
    guestRemove: { en: (who: string) => `Remove ${who}`, pt: (who: string) => `Remover ${who}` },
    guestInvalid: {
      en: "Write an email address, like name@example.com.",
      pt: "Escreva um email, como nome@exemplo.com.",
    },
    guestTwice: { en: "That guest is already on the list.", pt: "Esse convidado já está na lista." },
    calendar: { en: "Calendar", pt: "Calendário" },
    deleteTitle: { en: "Delete Event", pt: "Eliminar Evento" },
    scopeSaveTitle: { en: "Save a Repeating Event", pt: "Guardar um Evento que Se Repete" },
    scopeDeleteTitle: { en: "Delete a Repeating Event", pt: "Eliminar um Evento que Se Repete" },
    scopeDescription: {
      en: "This event repeats. Choose whether the change is for this one only, or for every time it happens.",
      pt: "Este evento repete-se. Escolha se a alteração é só para este ou para todas as vezes.",
    },
    scopeThis: { en: "This Event", pt: "Este Evento" },
    scopeAll: { en: "All Events", pt: "Todos os Eventos" },
  },
  list: {
    title: { en: "Calendars", pt: "Calendários" },
    description: {
      en: "Your calendars and those shared with you. Check one to show its events.",
      pt: "Os seus calendários e os partilhados consigo. Marque um para ver os seus eventos.",
    },
    add: { en: "Add Calendar", pt: "Adicionar Calendário" },
    more: { en: (name: string) => `More for ${name}`, pt: (name: string) => `Mais para ${name}` },
    rename: { en: "Rename", pt: "Mudar o Nome" },
    color: { en: "Color", pt: "Cor" },
    share: { en: "Share", pt: "Partilhar" },
    export: { en: "Export", pt: "Exportar" },
    shared: { en: "Shared", pt: "Partilhado" },
    pending: { en: "Invitation Pending", pt: "Convite Pendente" },
    accept: { en: "Accept Invitation", pt: "Aceitar Convite" },
    visibilityFailed: {
      en: "That calendar couldn't be shown or hidden. Please try again.",
      pt: "Não foi possível mostrar ou esconder esse calendário. Tente novamente.",
    },
    empty: { en: "No Calendars", pt: "Sem Calendários" },
    emptyDescription: {
      en: "Add a calendar to start keeping your events here.",
      pt: "Adicione um calendário para começar a guardar aqui os seus eventos.",
    },
  },
  calendarForm: {
    addTitle: { en: "Add Calendar", pt: "Adicionar Calendário" },
    editTitle: { en: "Edit Calendar", pt: "Editar Calendário" },
    name: { en: "Name", pt: "Nome" },
    nameRequired: { en: "Give the calendar a name.", pt: "Dê um nome ao calendário." },
    color: { en: "Color", pt: "Cor" },
    description: { en: "Description", pt: "Descrição" },
    deleteTitle: { en: (name: string) => `Delete ${name}`, pt: (name: string) => `Eliminar ${name}` },
    deleteWarning: {
      en: "Every event in this calendar is deleted with it, for everyone it is shared with.",
      pt: "Todos os eventos deste calendário são eliminados com ele, para todos com quem está partilhado.",
    },
  },
  share: {
    title: { en: (name: string) => `Share ${name}`, pt: (name: string) => `Partilhar ${name}` },
    find: { en: "Find an Account", pt: "Procurar uma Conta" },
    findDescription: {
      en: "Write the Identifier of the account to share with. We never search by email.",
      pt: "Escreva o Identificador da conta com quem partilhar. Nunca procuramos por email.",
    },
    identifier: { en: "Identifier", pt: "Identificador" },
    findButton: { en: "Find", pt: "Procurar" },
    finding: { en: "Finding…", pt: "A procurar…" },
    notFound: { en: "No account has that Identifier.", pt: "Nenhuma conta tem esse Identificador." },
    fingerprint: { en: "Fingerprint", pt: "Impressão Digital" },
    fingerprintDescription: {
      en: "Ask them to read you the fingerprint in their Account Settings. If it differs, don't share.",
      pt: "Peça-lhe que leia a impressão digital nas Definições da Conta. Se for diferente, não partilhe.",
    },
    permissions: { en: "Permissions", pt: "Permissões" },
    read: { en: "Read", pt: "Ler" },
    write: { en: "Write", pt: "Escrever" },
    delete: { en: "Delete", pt: "Eliminar" },
    share: { en: "Share", pt: "Partilhar" },
    warning: {
      en: "They'll be able to read everything in this calendar.",
      pt: "Vão poder ler tudo o que está neste calendário.",
    },
    shareButton: { en: "Share", pt: "Partilhar" },
    shared: { en: "Shared.", pt: "Partilhado." },
    members: { en: "Members", pt: "Membros" },
    membersDescription: {
      en: "Everyone who can open this calendar, and what each of them may do.",
      pt: "Todos os que podem abrir este calendário, e o que cada um pode fazer.",
    },
    owner: { en: "Owner", pt: "Proprietário" },
    pending: { en: "Invitation Pending", pt: "Convite Pendente" },
    removeTitle: { en: (who: string) => `Remove ${who}`, pt: (who: string) => `Remover ${who}` },
    removeWarning: {
      en: "They stop getting this calendar at once. We then make a new key for it, so nothing written after today can be read by them. What they already saw, they may have kept.",
      pt: "Deixam de receber este calendário de imediato. Depois criamos uma chave nova, para que nada escrito a partir de agora possa ser lido por eles. O que já viram, podem ter guardado.",
    },
    removed: { en: "Removed.", pt: "Removido." },
    you: { en: "You", pt: "A Sua Conta" },
    permissionsOf: { en: (who: string) => `Permissions of ${who}`, pt: (who: string) => `Permissões de ${who}` },
  },
  invitation: {
    title: { en: (name: string) => `Accept ${name}`, pt: (name: string) => `Aceitar ${name}` },
    sharedBy: { en: "Shared By", pt: "Partilhado por" },
    sharedByDescription: {
      en: "The account that invited you to this calendar.",
      pt: "A conta que o convidou para este calendário.",
    },
    fingerprintOf: {
      en: (who: string) => `Fingerprint of ${who}`,
      pt: (who: string) => `Impressão Digital de ${who}`,
    },
    compare: {
      en: (who: string) =>
        `Compare it with the fingerprint ${who} reads you from their Account Settings. If it differs, don't accept: someone else may be posing as them.`,
      pt: (who: string) =>
        `Compare-a com a impressão digital que ${who} lhe ler nas Definições da Conta. Se for diferente, não aceite: outra pessoa pode estar a fazer-se passar por essa conta.`,
    },
    reading: { en: "Reading who shared it…", pt: "A ler quem o partilhou…" },
    accept: { en: "Accept", pt: "Aceitar" },
    accepted: { en: "Invitation accepted.", pt: "Convite aceite." },
  },
  import: {
    title: { en: "Import Events", pt: "Importar Eventos" },
    file: { en: "Calendar File (.ics)", pt: "Ficheiro de Calendário (.ics)" },
    chooseFile: { en: "Choose a File", pt: "Escolher um Ficheiro" },
    noFile: { en: "No file chosen.", pt: "Nenhum ficheiro escolhido." },
    fileHint: {
      en: "Export it from Google Calendar, Proton Calendar or any other calendar.",
      pt: "Exporte-o do Google Calendar, do Proton Calendar ou de outro calendário.",
    },
    fileInvalid: {
      en: "Choose a calendar file ending in .ics.",
      pt: "Escolha um ficheiro de calendário terminado em .ics.",
    },
    target: { en: "Into Calendar", pt: "Para o Calendário" },
    importButton: { en: "Import", pt: "Importar" },
    importing: { en: "Importing…", pt: "A importar…" },
    summary: { en: "Import Summary", pt: "Resumo da Importação" },
    summaryDescription: {
      en: "What was added to the calendar, and what was left out and why.",
      pt: "O que foi adicionado ao calendário, e o que ficou de fora e porquê.",
    },
    imported: {
      en: (count: number) => (count === 1 ? "1 event imported." : `${count} events imported.`),
      pt: (count: number) => (count === 1 ? "1 evento importado." : `${count} eventos importados.`),
    },
    skipped: {
      en: (count: number) => (count === 1 ? "1 event skipped:" : `${count} events skipped:`),
      pt: (count: number) => (count === 1 ? "1 evento ignorado:" : `${count} eventos ignorados:`),
    },
    line: { en: (line: number) => `Line ${line}`, pt: (line: number) => `Linha ${line}` },
    reason: {
      unterminated: {
        en: "It never ends (its END:VEVENT is missing).",
        pt: "Nunca termina (falta o END:VEVENT).",
      },
      cancelled: { en: "It was cancelled.", pt: "Foi cancelado." },
      duplicate: { en: "Another event already has its UID.", pt: "Outro evento já tem o mesmo UID." },
      "missing-start": { en: "It has no start.", pt: "Não tem início." },
      "unsupported-rule": { en: "Its repeat rule can't be read.", pt: "A regra de repetição não pode ser lida." },
      "unknown-time-zone": { en: "Its time zone is unknown.", pt: "O fuso horário é desconhecido." },
      invalid: { en: "It couldn't be read.", pt: "Não pôde ser lido." },
    } satisfies Record<IcsSkipReason, { en: string; pt: string }>,
  },
  color: {
    blue: { en: "Blue", pt: "Azul" },
    green: { en: "Green", pt: "Verde" },
    red: { en: "Red", pt: "Vermelho" },
    orange: { en: "Orange", pt: "Laranja" },
    purple: { en: "Purple", pt: "Roxo" },
    teal: { en: "Teal", pt: "Azul-Petróleo" },
    pink: { en: "Pink", pt: "Rosa" },
    gray: { en: "Gray", pt: "Cinzento" },
    other: { en: "Its Own Color", pt: "Cor Própria" },
  },
  locked: {
    title: { en: "Your Data Is Locked", pt: "Os Seus Dados Estão Bloqueados" },
    description: {
      en: "Your events are end-to-end encrypted. Open them on this device with a passkey or your recovery phrase.",
      pt: "Os seus eventos estão cifrados de ponta a ponta. Abra-os neste dispositivo com uma chave de acesso ou a sua frase de recuperação.",
    },
    passkey: { en: "Unlock With a Passkey", pt: "Desbloquear com uma Chave de Acesso" },
    recoveryPhrase: { en: "Use Your Recovery Phrase", pt: "Usar a Frase de Recuperação" },
  },
  /**
   * A folder's key rotation: a member's account or Access was deleted, so the calendar needs a new key before anything
   * is added. A member who may share renews it (`renew…`); the others read and wait (`waiting…`). `refused`: a write
   * the server refused meanwhile (`failureWords`).
   */
  rotation: {
    renewTitle: { en: "Someone Left This Folder", pt: "Alguém Saiu Desta Pasta" },
    renewDescription: {
      en: "Give it a new key so they can't read anything added next.",
      pt: "Dê-lhe uma nova chave para que não leia nada do que for adicionado a seguir.",
    },
    renew: { en: "Renew Key", pt: "Renovar Chave" },
    renewing: { en: "Renewing…", pt: "A renovar…" },
    renewed: { en: "Key renewed.", pt: "Chave renovada." },
    waitingTitle: { en: "Waiting for a New Key", pt: "À Espera de uma Nova Chave" },
    waitingDescription: {
      en: "Someone left this folder. You can read it, and you can add to it again once a member who shares it renews its key.",
      pt: "Alguém saiu desta pasta. Pode lê-la, e poderá voltar a adicionar quando um membro que a partilha renovar a sua chave.",
    },
    refused: {
      renew: {
        en: "Someone left this folder: renew its key, then try again.",
        pt: "Alguém saiu desta pasta: renove a sua chave e tente novamente.",
      },
      wait: {
        en: "Someone left this folder: you can add to it again once a member who shares it renews its key.",
        pt: "Alguém saiu desta pasta: poderá voltar a adicionar quando um membro que a partilha renovar a sua chave.",
      },
    },
  },
  /**
   * Events of a calendar that failed their check (signed by no member's key, or a ciphertext that doesn't open): never
   * shown, counted on one card per calendar, so the rest of the calendar opens.
   */
  unverified: {
    title: {
      en: (count: number) => (count === 1 ? "1 Event Can't Be Verified" : `${count} Events Can't Be Verified`),
      pt: (count: number) =>
        count === 1 ? "1 Evento Não Pode Ser Verificado" : `${count} Eventos Não Podem Ser Verificados`,
    } as CalendarCountText,
    description: {
      en: (count: number) =>
        count === 1
          ? "It was changed, or signed by someone who isn't a member, so it isn't shown. Everything else in this calendar is."
          : "They were changed, or signed by someone who isn't a member, so they aren't shown. Everything else in this calendar is.",
      pt: (count: number) =>
        count === 1
          ? "Foi alterado, ou assinado por alguém que não é membro, por isso não é mostrado. Tudo o resto deste calendário é."
          : "Foram alterados, ou assinados por alguém que não é membro, por isso não são mostrados. Tudo o resto deste calendário é.",
    } as CalendarCountText,
  },
  reminderChannel: {
    title: { en: "How Reminders Reach You", pt: "Como os Lembretes Chegam até Si" },
    description: {
      en: "Choose how each reminder tells you an event is coming. Pick one way or several. Only you are affected: everyone else in the calendar chooses for themselves.",
      pt: "Escolha como cada lembrete lhe diz que um evento se aproxima. Escolha uma forma ou várias. Só se aplica a si: cada pessoa do calendário escolhe por si.",
    },
    defaultTitle: { en: "Default Reminder Channels", pt: "Canais Predefinidos dos Lembretes" },
    defaultDescription: {
      en: "Every reminder you haven't chosen for reaches you by these channels, in every calendar.",
      pt: "Todos os lembretes para os quais não escolheu chegam até si por estes canais, em todos os calendários.",
    },
    defaultUse: { en: "Use My Default", pt: "Usar a Minha Predefinição" },
    defaultInUse: { en: "Your Default", pt: "A Sua Predefinição" },
    contact: { en: "Contact Communication", pt: "Comunicação por Contacto" },
    contactDescription: {
      en: "An email to the Contacts of your account.",
      pt: "Um email para os Contactos da sua conta.",
    },
    application: { en: "Application Communication", pt: "Comunicação na Aplicação" },
    applicationDescription: {
      en: "A Communication in your account, shown in the bell at the top of the page.",
      pt: "Uma Comunicação na sua conta, mostrada no sino no topo da página.",
    },
    device: { en: "Device Notification", pt: "Notificação no Dispositivo" },
    deviceDescription: {
      en: "A notification on the devices you allowed, such as this browser or your phone.",
      pt: "Uma notificação nos dispositivos que permitiu, como este navegador ou o seu telemóvel.",
    },
    channelRequired: {
      en: "Choose at least one channel, or use your default.",
      pt: "Escolha pelo menos um canal, ou use a sua predefinição.",
    },
    devicesTitle: { en: "Devices", pt: "Dispositivos" },
    devicesDescription: {
      en: "The devices that show your Device Notifications. Remove one to stop its notifications.",
      pt: "Os dispositivos que mostram as suas Notificações no Dispositivo. Remova um para parar as suas notificações.",
    },
    deviceAdd: { en: "Allow This Device", pt: "Permitir Este Dispositivo" },
    deviceDelete: { en: "Remove Device", pt: "Remover Dispositivo" },
    devicesNone: {
      en: "No devices yet. Allow this one to get Device Notifications here.",
      pt: "Ainda sem dispositivos. Permita este para receber aqui as Notificações no Dispositivo.",
    },
    deviceDenied: {
      en: "This browser blocked notifications. Allow them in its settings, then try again.",
      pt: "Este navegador bloqueou as notificações. Permita-as nas definições dele e tente de novo.",
    },
  },
} as const;

/**
 * A text in the reader's language.
 *
 * @example
 * say(CALENDAR_WORDS.common.save, "en"); // "Save"
 */
export function say(text: CalendarText, locale: CalendarLocale): string {
  return text[locale];
}

/**
 * The language tag dates and times are written in (`Intl`): American English, European Portuguese.
 *
 * @example
 * new Intl.DateTimeFormat(intlLocale("pt"), { weekday: "long" }); // "segunda-feira"…
 */
export function intlLocale(locale: CalendarLocale): string {
  return locale === "pt" ? "pt-PT" : "en-US";
}
