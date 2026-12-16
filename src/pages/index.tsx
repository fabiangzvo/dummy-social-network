import { useContext, useMemo } from "react";
import Head from "next/head";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { Box, Button, Flex } from "@chakra-ui/react";
import { TbCompass } from "react-icons/tb";

import { AuthContext } from "@context/AuthContext";
import Navbar from "@components/navbar";
import LumaLogo from "@components/lumaLogo";

const Login = dynamic(() => import("@components/login"), { ssr: false });

export default function Home() {
  const { isAuthenticated } = useContext(AuthContext);
  const router = useRouter();

  const component = useMemo(() => {
    if (!isAuthenticated) return <Login />;

    return (
      <>
        <Navbar />
        <div className="app-shell">
          <Flex
            direction="column"
            align="center"
            justify="center"
            minH="90dvh"
            gap={4}
            px={6}
            textAlign="center"
          >
            <LumaLogo size={42} showWordmark wordmarkSize="2rem" />
            <Box color="gray.500" maxW="420px" fontSize="sm">
              Inicio en construcción. Mientras tanto puedes descubrir
              publicaciones en Explorar.
            </Box>
            <Button
              type="button"
              onClick={() => router.push("/explore")}
              bg="#FF5A4E"
              color="#ffffff"
              borderRadius="full"
              px={6}
              leftIcon={<TbCompass size={18} aria-hidden="true" />}
              _hover={{ bg: "#e64a3e" }}
            >
              Ir a Explorar
            </Button>
          </Flex>
        </div>
      </>
    );
  }, [isAuthenticated, router]);

  return (
    <>
      <Head>
        <title>Luma</title>
        <meta name="description" content="Luma — Una red hecha de fotos y de las personas detrás de ellas." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/luma-logo.svg" />
      </Head>
      {component}
    </>
  );
}
