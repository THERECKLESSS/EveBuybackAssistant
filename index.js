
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

// NEW MEMBER: AUTOMATIC ROLE + WELCOME MESSAGE
client.on(Events.GuildMemberAdd, async member => {
  // Assign Member role
  const memberRole = member.guild.roles.cache.find(
    role => role.name === 'Member'
  );

  if (memberRole) {
    try {
      await member.roles.add(memberRole);
      console.log(`Member role assigned: ${member.user.tag}`);
    } catch (error) {
      console.error('Member role assignment failed:', error);
    }
  } else {
    console.log('Member role not found!');
  }

  // Find general channel
  const channel = member.guild.channels.cache.find(
    ch => ch.name === 'general' && ch.isTextBased()
  );

  if (!channel) {
    console.log('General channel not found!');
    return;
  }

  // Welcome embed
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
    await channel.send({ embeds: [welcomeEmbed] });
    console.log(`Welcome message sent: ${member.user.tag}`);
  } catch (error) {
    console.error('Welcome message failed:', error);
  }
});

// SLASH COMMANDS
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
