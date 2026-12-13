
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const Parser = require('rss-parser');

const {
  Client,
  GatewayIntentBits,
  Events,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

const parser = new Parser({
  customFields: {
    item: [
      ['content:encoded', 'contentEncoded'],
      ['media:content', 'mediaContent'],
      ['media:thumbnail', 'mediaThumbnail']
    ]
  }
});

// CHANNEL SETTINGS
const NEWS_CHANNEL_ID = '1581656495488245971';
const LINKS_CHANNEL_ID = '1581657382616830023';

const POLL_INTERVAL = 5 * 60 * 1000;

const STATE_FILE = path.join(__dirname, 'rss-state.json');
const LINKS_STATE_FILE = path.join(__dirname, 'links-posted.json');

// OFFICIAL EVE ONLINE NEWS FEED
const feeds = [
  {
    name: 'EVE ONLINE NEWS',
    url: 'https://www.eveonline.com/rss',
    color: 0x3498DB
  }
];

let seenItems = new Set();
let rssInitialized = false;
let checkingRSS = false;

// LOAD RSS HISTORY
function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = JSON.parse(
        fs.readFileSync(STATE_FILE, 'utf8')
      );

      seenItems = new Set(data.seen || []);
      rssInitialized = true;

      console.log(`RSS state loaded: ${seenItems.size} articles.`);
    }
  } catch (error) {
    console.error('RSS state could not be loaded:', error);
  }
}

// SAVE RSS HISTORY
function saveState() {
  try {
    fs.writeFileSync(
      STATE_FILE,
      JSON.stringify({
        seen: [...seenItems].slice(-500)
      }, null, 2),
      'utf8'
    );
  } catch (error) {
    console.error('RSS state could not be saved:', error);
  }
}

// EXTRACT IMAGE FROM RSS ITEM
function extractImage(item) {
  const content =
    item.contentEncoded ||
    item.content ||
    item.summary ||
    '';

  const imageMatch = content.match(
    /<img[^>]+src=["']([^"']+)["']/i
  );

  if (imageMatch) {
    return imageMatch[1];
  }

  if (item.enclosure?.url) {
    return item.enclosure.url;
  }

  const media = item.mediaContent || item.mediaThumbnail;

  if (media) {
    if (typeof media === 'string') {
      return media;
    }

    if (media.$?.url) {
      return media.$.url;
    }
  }

  return null;
}

// AUTOMATIC EVE LINKS GUIDE
async function postLinksGuide() {
  try {
    if (fs.existsSync(LINKS_STATE_FILE)) {
      console.log('EVE Links guide already posted.');
      return;
    }

    const channel = await client.channels.fetch(LINKS_CHANNEL_ID);

    if (!channel || !channel.isTextBased()) {
      console.error('EVE Links channel not found!');
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0x3498DB)
      .setTitle('🔗 ESSENTIAL EVE ONLINE RESOURCES')
      .setDescription(
        'Useful websites and tools to help you navigate New Eden.\n\n' +
        'Bookmark these resources and make your journey easier!'
      )
      .addFields(
        {
          name: '📚 Learning & Guides',
          value:
            '[EVE University](https://wiki.eveuniversity.org/)\n' +
            '[EVE Online Official](https://www.eveonline.com/)'
        },
        {
          name: '⚔️ PvP & Killboards',
          value: '[zKillboard](https://zkillboard.com/)'
        },
        {
          name: '🗺️ Maps & Navigation',
          value: '[DOTLAN EVE Maps](https://evemaps.dotlan.net/)'
        },
        {
          name: '💰 Market & Trading',
          value: '[Janice](https://janice.e-351.com/)'
        },
        {
          name: '🚀 Fitting & Ship Planning',
          value:
            '[EVE Workbench](https://www.eveworkbench.com/)\n' +
            '[Pyfa](https://github.com/pyfa-org/Pyfa)'
        },
        {
          name: '📡 Official News & Updates',
          value: '[EVE Online News](https://www.eveonline.com/news)'
        }
      )
      .setFooter({
        text: 'EveBuyback • Useful Tools for New Eden'
      })
      .setTimestamp();

    await channel.send({ embeds: [embed] });

    fs.writeFileSync(
      LINKS_STATE_FILE,
      JSON.stringify({
        posted: true,
        date: new Date().toISOString()
      }, null, 2)
    );

    console.log('EVE Links guide posted successfully!');

  } catch (error) {
    console.error('EVE Links guide error:', error);
  }
}

// EVE ONLINE NEWS MONITOR
async function checkRSS() {
  if (checkingRSS) return;

  checkingRSS = true;

  try {
    const channel = await client.channels.fetch(NEWS_CHANNEL_ID);

    if (!channel || !channel.isTextBased()) {
      console.error('EVE Updates channel not found!');
      return;
    }

    for (const feed of feeds) {
      try {
        const result = await parser.parseURL(feed.url);

        const items = (result.items || [])
          .filter(item => item.link);

        if (!rssInitialized) {
          items.forEach(item => {
            seenItems.add(item.guid || item.link);
          });

          console.log(`RSS initialized: ${feed.name}`);
          continue;
        }

        const newItems = items
          .filter(item => !seenItems.has(item.guid || item.link))
          .reverse();

        for (const item of newItems) {
          const identifier = item.guid || item.link;

          const imageUrl = extractImage(item);

          const dateValue =
            item.isoDate ||
            item.pubDate ||
            item.date;

          const date = dateValue
            ? new Date(dateValue)
            : null;

          const formattedDate =
            date && !isNaN(date.getTime())
              ? date.toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC'
                })
              : 'Publication date unavailable';

          const description =
            item.contentSnippet ||
            item.summary ||
            'Read the full article below.';

          const embed = new EmbedBuilder()
            .setColor(feed.color)
            .setAuthor({
              name: feed.name
            })
            .setTitle(
              (item.title || 'EVE Online News').slice(0, 256)
            )
            .setURL(item.link)
            .setDescription(description.slice(0, 3500))
            .addFields({
              name: '📅 Published',
              value: formattedDate,
              inline: true
            })
            .setFooter({
              text: 'EveBuyback Assistant • Official EVE Online News'
            });

          if (date && !isNaN(date.getTime())) {
            embed.setTimestamp(date);
          }

          if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
            embed.setImage(imageUrl);
          }

          await channel.send({
            embeds: [embed]
          });

          seenItems.add(identifier);
          saveState();

          console.log(`News posted: ${item.title}`);
        }

      } catch (error) {
        console.error(
          `RSS error (${feed.name}):`,
          error.message
        );
      }
    }

    if (!rssInitialized) {
      rssInitialized = true;
      saveState();

      console.log('RSS initialized. Old articles skipped.');
    }

    seenItems = new Set([...seenItems].slice(-500));
    saveState();

  } catch (error) {
    console.error('RSS monitoring error:', error);

  } finally {
    checkingRSS = false;
  }
}

// SLASH COMMANDS
const commands = [
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('EveBuyback Assistant commands'),

  new SlashCommandBuilder()
    .setName('rates')
    .setDescription('View current EveBuyback rates'),

  new SlashCommandBuilder()
    .setName('support')
    .setDescription('Get EveBuyback support'),

  new SlashCommandBuilder()
    .setName('discount')
    .setDescription('Get your MarkeeDragon discount code'),

  new SlashCommandBuilder()
    .setName('info')
    .setDescription('About EveBuyback')
].map(command => command.toJSON());

// BOT STARTUP
client.once(Events.ClientReady, async () => {
  console.log(`Online: ${client.user.tag}`);

  const rest = new REST({
    version: '10'
  }).setToken(process.env.DISCORD_TOKEN);

  try {
    await rest.put(
      Routes.applicationCommands(client.user.id),
      {
        body: commands
      }
    );

    console.log('Slash commands registered!');

  } catch (error) {
    console.error('Slash command registration failed:', error);
  }

  loadState();

  await postLinksGuide();

  await checkRSS();

  setInterval(checkRSS, POLL_INTERVAL);

  console.log('EVE Online News monitoring is active.');
});

// NEW MEMBER: AUTOMATIC ROLE + WELCOME MESSAGE
client.on(Events.GuildMemberAdd, async member => {
  try {
    await member.guild.roles.fetch();

    const memberRole = member.guild.roles.cache.find(
      role => role.name === 'Member'
    );

    if (memberRole) {
      await member.roles.add(memberRole);

      console.log(`Member role assigned: ${member.user.tag}`);

    } else {
      console.log('Member role not found!');
    }

  } catch (error) {
    console.error('Member role assignment failed:', error);
  }

  const channel = member.guild.channels.cache.find(
    ch => ch.name === 'general' && ch.isTextBased()
  );

  if (!channel) {
    console.log('General channel not found!');
    return;
  }

  const welcomeEmbed = new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle('🚀 WELCOME TO EVEBUYBACK')
    .setDescription(
      `Welcome aboard, ${member}!\n\n` +
      `Welcome to the EveBuyback community!\n\n` +
      `Whether you're trading, hauling, producing or looking for better deals, we're here to help you make the most of New Eden.\n\n` +
      `**GET STARTED**\n\n` +
      `📜 Read our #rules.\n` +
      `ℹ️ Check #information for buyback details.\n` +
      `🛟 Visit #support if you need assistance.\n` +
      `📊 Use /rates to view current buyback rates.\n\n` +
      `Your journey starts here!\n\n` +
      `**Sell Smart. Fly Rich.**`
    )
    .setThumbnail(member.user.displayAvatarURL())
    .setFooter({
      text: 'EveBuyback • New Eden Trading Community'
    })
    .setTimestamp();

  try {
    await channel.send({
      embeds: [welcomeEmbed]
    });

    console.log(`Welcome message sent: ${member.user.tag}`);

  } catch (error) {
    console.error('Welcome message failed:', error);
  }
});

// SLASH COMMAND RESPONSES
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const replies = {
    help:
      '**EveBuyback Assistant**\n/help /rates /support /discount /info',

    rates:
      '📊 Current buyback rates: https://evebuyback.net/rates.html',

    support:
      '🛟 Need help? Visit our #support channel.',

    discount:
      '🎟️ Use code **EVEBUYBACK** on MarkeeDragon for an extra 3% discount!',

    info:
      '🚀 EveBuyback — Sell Smart. Fly Rich.\nhttps://evebuyback.net'
  };

  await interaction.reply({
    content: replies[interaction.commandName],
    ephemeral: true
  });
});

// LOGIN
client.login(process.env.DISCORD_TOKEN);
