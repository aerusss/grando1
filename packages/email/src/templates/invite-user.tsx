import * as React from 'react';
import { Body, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components';

interface InviteUserEmailProps {
  invitedName: string;
  tenantName: string;
  inviteUrl: string;
}

export function InviteUserEmail({ invitedName, tenantName, inviteUrl }: InviteUserEmailProps) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>Você foi convidado para acessar o AutoCRM de {tenantName}</Preview>
      <Body style={{ fontFamily: 'Arial, sans-serif', backgroundColor: '#f8fafc' }}>
        <Container style={{ backgroundColor: '#ffffff', padding: '32px', borderRadius: '12px' }}>
          <Heading>Bem-vindo ao AutoCRM</Heading>
          <Text>Olá, {invitedName}.</Text>
          <Text>
            Você foi convidado para acessar o painel da loja <strong>{tenantName}</strong>.
          </Text>
          <Text>
            <Link href={inviteUrl}>Clique aqui para criar sua senha e entrar</Link>.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
