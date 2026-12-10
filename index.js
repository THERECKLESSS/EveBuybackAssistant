
require('dotenv').config();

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

client.once(Events.ClientReady, async () => {
  console.log(`Online: ${client.user.tag}`);

  const rest = new REST({ version: '10' })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    { body: commands }
  );

  console.log('Slash commands registered!');
});

client.on(Events.GuildMemberAdd, async member => {
  const channel = member.guild.channels.cache.find(
    ch => ch.name === 'general' && ch.isTextBased()
  );

  if (!channel) return;

  channel.send(
    `Welcome to EveBuyback, ${member}! 🚀\nSell Smart. Fly Rich.`
  );
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const replies = {
    help: '**EveBuyback Assistant**\n/help /rates /support /discount /info',
    rates: '📊 Current buyback rates: https://evebuyback.net/rates.html',
    support: '🛟 Need help? Visit our #support channel.',
    discount: '🎟️ Use code **EVEBUYBACK** on MarkeeDragon for an extra 3% discount!',
    info: '🚀 EveBuyback — Sell Smart. Fly Rich.\nhttps://evebuyback.net'
  };

  await interaction.reply({
    content: replies[interaction.commandName],
    ephemeral: true
  });
});

client.login(process.env.DISCORD_TOKEN);
