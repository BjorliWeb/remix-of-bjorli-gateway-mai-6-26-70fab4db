/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <Html lang="no" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Du er invitert som matredaktør på bjorli.no</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Du er invitert som matredaktør</Heading>
        <Text style={text}>
          En administrator på{' '}
          <Link href={siteUrl} style={link}>
            <strong>bjorli.no</strong>
          </Link>{' '}
          har invitert deg til å oppdatere åpningstider, menyer, bilder og
          meny-PDF for serveringsstedene. Trykk på knappen, og deretter på
          «Godta invitasjonen». Du velger eget passord og setter opp tofaktor.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Godta invitasjonen
        </Button>
        <Text style={footer}>
          Lenken er personlig og varer i 24 timer. Venter du ikke denne
          invitasjonen, kan du se bort fra e-posten. Avsender: {siteName}.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '20px 25px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#000000',
  margin: '0 0 20px',
}
const text = {
  fontSize: '14px',
  color: '#55575d',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
const link = { color: 'inherit', textDecoration: 'underline' }
const button = {
  backgroundColor: '#000000',
  color: '#ffffff',
  fontSize: '14px',
  border: '1px solid #000000',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
  [data-ogsb] .dm-btn { background-color: #ffffff !important; color: #000000 !important; }
`
