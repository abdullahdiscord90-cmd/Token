const { 
  Client, 
  GatewayIntentBits, 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  PermissionFlagsBits, 
  AttachmentBuilder,
  ChannelType
} = require('discord.js');
const fs = require('fs');

const CONFIG = {
  token: process.env.MTUyOTczNzY2MDc0MTE5Mzc3MA.GIPJ60.ro0SXV43RIS1AjtpnLU7ytgDw5DhCvrv0HmWvg,
  categoryId: process.env.CATEGORY_ID,
  supportRoleId: process.env.SUPPORT_ROLE_ID,
  logsChannelId: process.env.LOGS_CHANNEL_ID
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  if (message.content === '!setup-tickets') {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply('Admin permission required.');
    }
    
    const embed = new EmbedBuilder()
      .setTitle('Support Ticket System')
      .setDescription('Click the button below to open a support ticket.')
      .setColor('#5865F2');

    const createBtn = new ButtonBuilder()
      .setCustomId('create_ticket')
      .setLabel('Create Ticket')
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(createBtn);

    await message.channel.send({ embeds: [embed], components: [row] });
    await message.delete().catch(() => {});
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  const { guild, member, customId, channel } = interaction;

  if (customId === 'create_ticket') {
    const existing = guild.channels.cache.find(c => c.topic === member.id);
    if (existing) {
      return interaction.reply({
        content: `You already have an open ticket: ${existing}`,
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const ticketChannel = await guild.channels.create({
        name: `ticket-${member.user.username}`,
        type: ChannelType.GuildText,
        parent: CONFIG.categoryId || null,
        topic: member.id,
        permissionOverwrites: [
          {
            id: guild.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: member.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.ReadMessageHistory
            ]
          },
          {
            id: CONFIG.supportRoleId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.ReadMessageHistory
            ]
          }
        ]
      });

      const welcomeEmbed = new EmbedBuilder()
        .setTitle(`Ticket Opened - ${member.user.tag}`)
        .setDescription('Please state your issue clearly. Support staff will assist you shortly.')
        .setColor('#2ECC71');

      const closeBtn = new ButtonBuilder()
        .setCustomId('close_ticket')
        .setLabel('Close Ticket')
        .setStyle(ButtonStyle.Danger);

      const row = new ActionRowBuilder().addComponents(closeBtn);

      await ticketChannel.send({
        content: `<@${member.id}> | <@&${CONFIG.supportRoleId}>`,
        embeds: [welcomeEmbed],
        components: [row]
      });

      return interaction.editReply({
        content: `Ticket created: ${ticketChannel}`
      });
    } catch (err) {
      console.error(err);
      return interaction.editReply({
        content: 'Error creating ticket channel.'
      });
    }
  }

  if (customId === 'close_ticket') {
    const confirmBtn = new ButtonBuilder()
      .setCustomId('confirm_close')
      .setLabel('Confirm Close')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(confirmBtn);

    return interaction.reply({
      content: 'Are you sure you want to close this ticket?',
      components: [row],
      ephemeral: true
    });
  }

  if (customId === 'confirm_close') {
    await interaction.reply({ content: 'Closing ticket and generating transcript...' });

    try {
      const messages = await channel.messages.fetch({ limit: 100 });
      let transcriptText = `TRANSCRIPT FOR ${channel.name}\n`;
      transcriptText += `User ID: ${channel.topic || 'Unknown'}\n`;
      transcriptText += `Closed By: ${member.user.tag} (${member.id})\n`;
      transcriptText += `Date: ${new Date().toLocaleString()}\n\n`;

      messages.reverse().forEach(msg => {
        transcriptText += `[${msg.createdAt.toLocaleString()}] ${msg.author.tag}: ${msg.content}\n`;
      });

      if (!fs.existsSync('./transcripts')) {
        fs.mkdirSync('./transcripts');
      }

      const filePath = `./transcripts/transcript-${channel.id}.txt`;
      fs.writeFileSync(filePath, transcriptText);

      const attachment = new AttachmentBuilder(filePath);

      const logsChannel = guild.channels.cache.get(CONFIG.logsChannelId);
      if (logsChannel) {
        const logEmbed = new EmbedBuilder()
          .setTitle('Ticket Closed')
          .addFields(
            { name: 'Channel', value: `${channel.name}`, inline: true },
            { name: 'Closed By', value: `${member.user.tag}`, inline: true },
            { name: 'User ID', value: `${channel.topic}`, inline: true }
          )
          .setColor('#E74C3C');

        await logsChannel.send({ embeds: [logEmbed], files: [attachment] });
      }

      setTimeout(async () => {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        await channel.delete().catch(() => {});
      }, 3000);

    } catch (err) {
      console.error(err);
    }
  }
});

client.login(CONFIG.MTUyOTczNzY2MDc0MTE5Mzc3MA.GIPJ60.ro0SXV43RIS1AjtpnLU7ytgDw5DhCvrv0HmWvg);
