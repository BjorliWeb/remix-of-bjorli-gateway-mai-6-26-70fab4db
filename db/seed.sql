-- Isolated Matredaktør example data. Synthetic accounts only; no real recipients.
-- Passwords are random, unknown per-draft values. Tests use local magic-link delivery,
-- so no password or invitation secret is stored in this file.

INSERT INTO auth.users (
  instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
  confirmation_token,recovery_token,email_change,email_change_token_new,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000','20000000-0000-4000-8000-000000000001','authenticated','authenticated','food-admin@example.com',
  extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf')),now(),
  '','','','','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,'2026-01-03 09:00:00+00',now()
) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'20000000-0000-4000-8000-000000000001','email','20000000-0000-4000-8000-000000000001','{"sub":"20000000-0000-4000-8000-000000000001","email":"food-admin@example.com"}'::jsonb,'2026-01-03 09:00:00+00',now());

INSERT INTO auth.users (
  instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
  confirmation_token,recovery_token,email_change,email_change_token_new,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000','20000000-0000-4000-8000-000000000002','authenticated','authenticated','food-editor@example.com',
  extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf')),now(),
  '','','','','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,'2026-01-02 09:00:00+00',now()
) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'20000000-0000-4000-8000-000000000002','email','20000000-0000-4000-8000-000000000002','{"sub":"20000000-0000-4000-8000-000000000002","email":"food-editor@example.com"}'::jsonb,'2026-01-02 09:00:00+00',now());

INSERT INTO auth.users (
  instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
  confirmation_token,recovery_token,email_change,email_change_token_new,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000','20000000-0000-4000-8000-000000000003','authenticated','authenticated','event-moderator@example.com',
  extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf')),now(),
  '','','','','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,'2026-01-01 09:00:00+00',now()
) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'20000000-0000-4000-8000-000000000003','email','20000000-0000-4000-8000-000000000003','{"sub":"20000000-0000-4000-8000-000000000003","email":"event-moderator@example.com"}'::jsonb,'2026-01-01 09:00:00+00',now());

INSERT INTO auth.users (
  instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
  confirmation_token,recovery_token,email_change,email_change_token_new,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000','20000000-0000-4000-8000-000000000004','authenticated','authenticated','food-invitee@example.com',
  extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf')),now(),
  '','','','','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,'2026-01-04 09:00:00+00',now()
) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.identities (id,user_id,provider,provider_id,identity_data,created_at,updated_at)
VALUES (gen_random_uuid(),'20000000-0000-4000-8000-000000000004','email','20000000-0000-4000-8000-000000000004','{"sub":"20000000-0000-4000-8000-000000000004","email":"food-invitee@example.com"}'::jsonb,'2026-01-04 09:00:00+00',now());

INSERT INTO public.user_roles (user_id,role) VALUES
 ('20000000-0000-4000-8000-000000000001','admin'),
 ('20000000-0000-4000-8000-000000000002','food_editor'),
 ('20000000-0000-4000-8000-000000000003','moderator'),
 ('20000000-0000-4000-8000-000000000004','moderator')
ON CONFLICT (user_id,role) DO NOTHING;

INSERT INTO public.food_venues (id,slug,display_order) VALUES
 ('21000000-0000-4000-8000-000000000001','fjellkafe',1),
 ('21000000-0000-4000-8000-000000000002','loftet',2),
 ('21000000-0000-4000-8000-000000000003','heiskroa',3),
 ('21000000-0000-4000-8000-000000000004','fjellbua',4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.food_revisions (
 id,content,status,kind,request_key,build_job_id,created_by,activated_at
) VALUES (
 '10000000-0000-4000-8000-000000000001',$food_initial${
  "schemaVersion": 1,
  "revisionId": "10000000-0000-4000-8000-000000000001",
  "venues": [
    {
      "slug": "fjellkafe",
      "visible": true,
      "translations": {
        "no": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Hjemmelaget napolitansk-inspirert pizza midt i skisenteret, bakt på langtidshevet, hjemmelaget deig.",
          "description": "På pizzaene finner du rømme og bufast fra Avdem, Gangstad Blå, Dovre Brie og reinpølse fra Bjorli Fjellmat. Kom inn fra bakken til lunsj, del en pizza rundt bordet, eller ta den med hjem til hytta.",
          "practicalInfo": "Alle pizzaer kan lages med glutenfri bunn. Vi bruker hvetemel på kjøkkenet, så gjester med cøliaki bør ta hensyn til spor av gluten.",
          "location": "",
          "status": "approved"
        },
        "en": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Homemade Neapolitan-inspired pizza right in the ski resort, baked on slow-proved homemade dough.",
          "description": "Toppings include sour cream and bufast cheese from Avdem, Gangstad Blå, Dovre Brie and reindeer sausage from Bjorli Fjellmat. Ski in for lunch, share a pizza round the table, or take it back to the cabin.",
          "practicalInfo": "Every pizza can be made with a gluten-free base. We use wheat flour in the kitchen, so guests with coeliac disease should be aware of possible traces of gluten.",
          "location": "",
          "status": "approved"
        },
        "de": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Hausgemachte Pizza nach neapolitanischer Art mitten im Skigebiet, gebacken auf lange gereiftem, hausgemachtem Teig.",
          "description": "Auf die Pizzen kommen Sauerrahm und Bufast-Käse von Avdem, Gangstad Blå, Dovre Brie und Rentierwurst von Bjorli Fjellmat. Mittags direkt von der Piste herein, eine Pizza am Tisch teilen oder mit in die Hütte nehmen.",
          "practicalInfo": "Jede Pizza gibt es auch mit glutenfreiem Boden. In unserer Küche wird Weizenmehl verwendet; Gäste mit Zöliakie sollten mögliche Glutenspuren beachten.",
          "location": "",
          "status": "approved"
        },
        "nl": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Huisgemaakte pizza in Napolitaanse stijl midden in het skigebied, gebakken op lang gerezen, huisgemaakt deeg.",
          "description": "Op de pizza’s vind je zure room en bufast-kaas van Avdem, Gangstad Blå, Dovre Brie en rendierworst van Bjorli Fjellmat. Kom ’s middags binnen vanaf de piste, deel een pizza aan tafel of neem hem mee naar je hut.",
          "practicalInfo": "Elke pizza kan met een glutenvrije bodem worden gemaakt. In onze keuken gebruiken we tarwebloem; gasten met coeliakie moeten rekening houden met sporen van gluten.",
          "location": "",
          "status": "approved"
        },
        "da": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Hjemmelavet pizza i napolitansk stil midt i skicentret, bagt på langtidshævet, hjemmelavet dej.",
          "description": "På pizzaerne finder du cremefraiche og bufast-ost fra Avdem, Gangstad Blå, Dovre Brie og rensdyrpølse fra Bjorli Fjellmat. Kom ind fra pisten til frokost, del en pizza rundt om bordet, eller tag den med hjem i hytten.",
          "practicalInfo": "Alle pizzaer kan laves med glutenfri bund. Vi bruger hvedemel i køkkenet, så gæster med cøliaki bør tage højde for spor af gluten.",
          "location": "",
          "status": "approved"
        },
        "sv": {
          "name": "Bjorli Fjellkafe",
          "shortDescription": "Hemlagad pizza i napolitansk stil mitt i skidanläggningen, bakad på långjäst, hemlagad deg.",
          "description": "På pizzorna hittar du gräddfil och bufast-ost från Avdem, Gangstad Blå, Dovre Brie och renkorv från Bjorli Fjellmat. Kom in från backen till lunch, dela en pizza runt bordet eller ta med den hem till stugan.",
          "practicalInfo": "Alla pizzor kan göras med glutenfri botten. Vi använder vetemjöl i köket, så gäster med celiaki bör räkna med spår av gluten.",
          "location": "",
          "status": "approved"
        }
      },
      "images": [
        {
          "id": "slopes",
          "source": "builtin:slopes",
          "alt": {
            "no": "Bjorli Fjellkafe ved foten av de snødekte skibakkene på Bjorli.",
            "en": "Bjorli Fjellkafe at the foot of the snow-covered ski slopes in Bjorli.",
            "de": "Bjorli Fjellkafe am Fuß der verschneiten Skipisten in Bjorli.",
            "nl": "Bjorli Fjellkafe aan de voet van de besneeuwde skipistes in Bjorli.",
            "da": "Bjorli Fjellkafe ved foden af de snedækkede skipister på Bjorli.",
            "sv": "Bjorli Fjellkafe vid foten av de snötäckta skidbackarna i Bjorli."
          }
        },
        {
          "id": "pizza",
          "source": "builtin:pizza",
          "alt": {
            "no": "Hjemmelaget napolitansk-inspirert pizza med mozzarella og basilikum på Bjorli Fjellkafe.",
            "en": "Homemade Neapolitan-inspired pizza with mozzarella and basil at Bjorli Fjellkafe.",
            "de": "Hausgemachte Pizza nach neapolitanischer Art mit Mozzarella und Basilikum in der Bjorli Fjellkafe.",
            "nl": "Huisgemaakte pizza in Napolitaanse stijl met mozzarella en basilicum bij Bjorli Fjellkafe.",
            "da": "Hjemmelavet pizza i napolitansk stil med mozzarella og basilikum på Bjorli Fjellkafe.",
            "sv": "Hemlagad pizza i napolitansk stil med mozzarella och basilika på Bjorli Fjellkafe."
          }
        },
        {
          "id": "guest",
          "source": "builtin:guest",
          "alt": {
            "no": "Smilende gjest nyter hjemmelaget pizza i hyggelige omgivelser på Bjorli Fjellkafe.",
            "en": "Smiling guest enjoying homemade pizza in a cosy setting at Bjorli Fjellkafe.",
            "de": "Lächelnder Gast genießt hausgemachte Pizza in gemütlicher Atmosphäre in der Bjorli Fjellkafe.",
            "nl": "Lachende gast geniet van huisgemaakte pizza in een gezellige omgeving bij Bjorli Fjellkafe.",
            "da": "Smilende gæst nyder hjemmelavet pizza i hyggelige omgivelser på Bjorli Fjellkafe.",
            "sv": "Leende gäst njuter av hemlagad pizza i trivsam miljö på Bjorli Fjellkafe."
          }
        },
        {
          "id": "dining",
          "source": "builtin:dining",
          "alt": {
            "no": "Hjemmelaget pizza servert rundt bordet på Bjorli Fjellkafe.",
            "en": "Homemade pizza served around the table at Bjorli Fjellkafe.",
            "de": "Hausgemachte Pizza, am Tisch serviert in der Bjorli Fjellkafe.",
            "nl": "Huisgemaakte pizza aan tafel geserveerd bij Bjorli Fjellkafe.",
            "da": "Hjemmelavet pizza serveret rundt om bordet på Bjorli Fjellkafe.",
            "sv": "Hemlagad pizza serverad runt bordet på Bjorli Fjellkafe."
          }
        },
        {
          "id": "lounge",
          "source": "builtin:lounge",
          "alt": {
            "no": "Loungen på Bjorli Fjellkafe med gule fløyelsstoler rundt langbordet og peisovn.",
            "en": "The lounge at Bjorli Fjellkafe with yellow velvet chairs around a long table and a wood stove.",
            "de": "Die Lounge der Bjorli Fjellkafe mit gelben Samtsesseln um einen langen Tisch und einem Kaminofen.",
            "nl": "De lounge van Bjorli Fjellkafe met gele fluwelen stoelen rond een lange tafel en een houtkachel.",
            "da": "Loungen på Bjorli Fjellkafe med gule velourstole omkring et langbord og en brændeovn.",
            "sv": "Loungen på Bjorli Fjellkafe med gula sammetsfåtöljer runt ett långbord och en braskamin."
          }
        },
        {
          "id": "cafe",
          "source": "builtin:cafe",
          "alt": {
            "no": "Kafeen på Bjorli Fjellkafe med langbord og lykter.",
            "en": "The café at Bjorli Fjellkafe with long tables and lanterns.",
            "de": "Das Café der Bjorli Fjellkafe mit langen Tischen und Laternen.",
            "nl": "Het café van Bjorli Fjellkafe met lange tafels en lantaarns.",
            "da": "Caféen på Bjorli Fjellkafe med langborde og lanterner.",
            "sv": "Kaféet på Bjorli Fjellkafe med långbord och lyktor."
          }
        },
        {
          "id": "menu",
          "source": "builtin:menu",
          "alt": {
            "no": "Pizzameny for Bjorli Fjellkafe – åpne menyen som PDF.",
            "en": "Pizza menu for Bjorli Fjellkafe – open the menu as a PDF.",
            "de": "Pizzakarte der Bjorli Fjellkafe – Karte als PDF öffnen.",
            "nl": "Pizzakaart van Bjorli Fjellkafe – open de kaart als pdf.",
            "da": "Pizzamenu for Bjorli Fjellkafe – åbn menuen som PDF.",
            "sv": "Pizzameny för Bjorli Fjellkafe – öppna menyn som PDF."
          }
        }
      ],
      "menuPdf": "/meny/bjorli-fjellkafe-pizza-menu.pdf",
      "menuPdfLanguages": [
        "no"
      ],
      "menu": [
        {
          "id": "margherita",
          "position": 0,
          "visible": true,
          "priceNok": 239,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Margherita",
              "description": "San Marzano-tomat, fior di latte, basilikum, olivenolje"
            },
            "en": {
              "name": "Margherita",
              "description": "San Marzano tomato, fior di latte, basil, olive oil"
            },
            "de": {
              "name": "Margherita",
              "description": "San-Marzano-Tomate, Fior di Latte, Basilikum, Olivenöl"
            },
            "nl": {
              "name": "Margherita",
              "description": "San Marzano-tomaat, fior di latte, basilicum, olijfolie"
            },
            "da": {
              "name": "Margherita",
              "description": "San Marzano-tomat, fior di latte, basilikum, olivenolie"
            },
            "sv": {
              "name": "Margherita",
              "description": "San Marzano-tomat, fior di latte, basilika, olivolja"
            }
          }
        },
        {
          "id": "diavola",
          "position": 1,
          "visible": true,
          "priceNok": 259,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Diavola",
              "description": "San Marzano-tomat, fior di latte, italiensk salami, sterk pølse, basilikum"
            },
            "en": {
              "name": "Diavola",
              "description": "San Marzano tomato, fior di latte, Italian salami, spicy sausage, basil"
            },
            "de": {
              "name": "Diavola",
              "description": "San-Marzano-Tomate, Fior di Latte, italienische Salami, scharfe Wurst, Basilikum"
            },
            "nl": {
              "name": "Diavola",
              "description": "San Marzano-tomaat, fior di latte, Italiaanse salami, pittige worst, basilicum"
            },
            "da": {
              "name": "Diavola",
              "description": "San Marzano-tomat, fior di latte, italiensk salami, stærk pølse, basilikum"
            },
            "sv": {
              "name": "Diavola",
              "description": "San Marzano-tomat, fior di latte, italiensk salami, stark korv, basilika"
            }
          }
        },
        {
          "id": "sjogg",
          "position": 2,
          "visible": true,
          "priceNok": 279,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Sjogg",
              "description": "Rømme og bufast fra Avdem, Gangstad Blå, Dovre Brie med pepper, fior di latte"
            },
            "en": {
              "name": "Sjogg",
              "description": "Sour cream and bufast from Avdem, Gangstad Blå, peppered Dovre Brie, fior di latte"
            },
            "de": {
              "name": "Sjogg",
              "description": "Sauerrahm und Bufast von Avdem, Gangstad Blå, Dovre Brie mit Pfeffer, Fior di Latte"
            },
            "nl": {
              "name": "Sjogg",
              "description": "Zure room en bufast van Avdem, Gangstad Blå, Dovre Brie met peper, fior di latte"
            },
            "da": {
              "name": "Sjogg",
              "description": "Cremefraiche og bufast fra Avdem, Gangstad Blå, Dovre Brie med peber, fior di latte"
            },
            "sv": {
              "name": "Sjogg",
              "description": "Gräddfil och bufast från Avdem, Gangstad Blå, Dovre Brie med peppar, fior di latte"
            }
          }
        },
        {
          "id": "reinheimen",
          "position": 3,
          "visible": true,
          "priceNok": 279,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Reinheimen",
              "description": "Rømme og bufast fra Avdem, reinpølse fra Bjorli Fjellmat, rødløk, tyttebær"
            },
            "en": {
              "name": "Reinheimen",
              "description": "Sour cream and bufast from Avdem, reindeer sausage from Bjorli Fjellmat, red onion, lingonberries"
            },
            "de": {
              "name": "Reinheimen",
              "description": "Sauerrahm und Bufast von Avdem, Rentierwurst von Bjorli Fjellmat, rote Zwiebel, Preiselbeeren"
            },
            "nl": {
              "name": "Reinheimen",
              "description": "Zure room en bufast van Avdem, rendierworst van Bjorli Fjellmat, rode ui, vossenbessen"
            },
            "da": {
              "name": "Reinheimen",
              "description": "Cremefraiche og bufast fra Avdem, rensdyrpølse fra Bjorli Fjellmat, rødløg, tyttebær"
            },
            "sv": {
              "name": "Reinheimen",
              "description": "Gräddfil och bufast från Avdem, renkorv från Bjorli Fjellmat, rödlök, lingon"
            }
          }
        },
        {
          "id": "bla-pear",
          "position": 4,
          "visible": true,
          "priceNok": 279,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Blå pære",
              "description": "Rømme fra Avdem, blåmuggost, valnøtter, rødløk, pære, fior di latte"
            },
            "en": {
              "name": "Blå pære",
              "description": "Sour cream from Avdem, blue cheese, walnuts, red onion, pear, fior di latte"
            },
            "de": {
              "name": "Blå pære",
              "description": "Sauerrahm von Avdem, Blauschimmelkäse, Walnüsse, rote Zwiebel, Birne, Fior di Latte"
            },
            "nl": {
              "name": "Blå pære",
              "description": "Zure room van Avdem, blauwe kaas, walnoten, rode ui, peer, fior di latte"
            },
            "da": {
              "name": "Blå pære",
              "description": "Cremefraiche fra Avdem, blåskimmelost, valnødder, rødløg, pære, fior di latte"
            },
            "sv": {
              "name": "Blå pære",
              "description": "Gräddfil från Avdem, ädelost, valnötter, rödlök, päron, fior di latte"
            }
          }
        },
        {
          "id": "marinara-rinforzata",
          "position": 5,
          "visible": true,
          "priceNok": 259,
          "allergens": [],
          "translations": {
            "no": {
              "name": "Marinara Rinforzata",
              "description": "San Marzano-tomat, ansjos, oliven, kapers, hvitløk, oregano"
            },
            "en": {
              "name": "Marinara Rinforzata",
              "description": "San Marzano tomato, anchovies, olives, capers, garlic, oregano"
            },
            "de": {
              "name": "Marinara Rinforzata",
              "description": "San-Marzano-Tomate, Sardellen, Oliven, Kapern, Knoblauch, Oregano"
            },
            "nl": {
              "name": "Marinara Rinforzata",
              "description": "San Marzano-tomaat, ansjovis, olijven, kappertjes, knoflook, oregano"
            },
            "da": {
              "name": "Marinara Rinforzata",
              "description": "San Marzano-tomat, ansjoser, oliven, kapers, hvidløg, oregano"
            },
            "sv": {
              "name": "Marinara Rinforzata",
              "description": "San Marzano-tomat, sardeller, oliver, kapris, vitlök, oregano"
            }
          }
        }
      ],
      "categories": [
        {
          "id": "pizza",
          "position": 0,
          "names": {
            "no": "Pizza",
            "en": "Pizza",
            "de": "Pizza",
            "nl": "Pizza",
            "da": "Pizza",
            "sv": "Pizza"
          }
        }
      ],
      "opening": {
        "weekly": [],
        "exceptions": [
          {
            "id": "november-2026-11-01",
            "startDate": "2026-11-01",
            "endDate": "2026-11-01",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-01-main",
                "open": "10:00",
                "close": "17:00",
                "closesNextDay": false
              }
            ]
          },
          {
            "id": "november-2026-11-06",
            "startDate": "2026-11-06",
            "endDate": "2026-11-06",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-06-main",
                "open": "16:00",
                "close": "00:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-07",
            "startDate": "2026-11-07",
            "endDate": "2026-11-07",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-07-main",
                "open": "10:00",
                "close": "02:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-08",
            "startDate": "2026-11-08",
            "endDate": "2026-11-08",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-08-main",
                "open": "10:00",
                "close": "17:00",
                "closesNextDay": false
              }
            ]
          },
          {
            "id": "november-2026-11-13",
            "startDate": "2026-11-13",
            "endDate": "2026-11-13",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-13-main",
                "open": "16:00",
                "close": "00:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-14",
            "startDate": "2026-11-14",
            "endDate": "2026-11-14",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-14-main",
                "open": "10:00",
                "close": "02:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-15",
            "startDate": "2026-11-15",
            "endDate": "2026-11-15",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-15-main",
                "open": "10:00",
                "close": "17:00",
                "closesNextDay": false
              }
            ]
          },
          {
            "id": "november-2026-11-20",
            "startDate": "2026-11-20",
            "endDate": "2026-11-20",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-20-main",
                "open": "16:00",
                "close": "00:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-21",
            "startDate": "2026-11-21",
            "endDate": "2026-11-21",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-21-main",
                "open": "10:00",
                "close": "02:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-22",
            "startDate": "2026-11-22",
            "endDate": "2026-11-22",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-22-main",
                "open": "10:00",
                "close": "17:00",
                "closesNextDay": false
              }
            ]
          },
          {
            "id": "november-2026-11-27",
            "startDate": "2026-11-27",
            "endDate": "2026-11-27",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-27-main",
                "open": "16:00",
                "close": "00:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-28",
            "startDate": "2026-11-28",
            "endDate": "2026-11-28",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-28-main",
                "open": "10:00",
                "close": "02:00",
                "closesNextDay": true
              }
            ]
          },
          {
            "id": "november-2026-11-29",
            "startDate": "2026-11-29",
            "endDate": "2026-11-29",
            "closed": false,
            "note": "",
            "intervals": [
              {
                "id": "november-2026-11-29-main",
                "open": "10:00",
                "close": "17:00",
                "closesNextDay": false
              }
            ]
          }
        ]
      },
      "openingText": {
        "no": "Bjorli Fjellkafe har åpent med kafé og varmestue i hele heisens åpningstid. Kafeen er betjent, og varmestuen ligger i andre etasje. Loungen åpner i desember 2026.",
        "en": "Bjorli Fjellkafe’s café and warming room are open whenever the lifts are running. The café is staffed, and the warming room is on the first floor (one floor up). Loungen (the lounge) opens in December 2026.",
        "de": "Café und Aufwärmraum der Bjorli Fjellkafe sind während der gesamten Liftbetriebszeiten geöffnet. Das Café ist bedient, der Aufwärmraum liegt im ersten Obergeschoss. Die Loungen (Lounge) öffnet im Dezember 2026.",
        "nl": "Het café en de opwarmruimte van Bjorli Fjellkafe zijn open zolang de liften draaien. Het café is bemand en de opwarmruimte ligt op de eerste verdieping. Loungen (de lounge) gaat open in december 2026.",
        "da": "Bjorli Fjellkafe har åbent med café og varmestue i hele liftens åbningstid. Caféen er betjent, og varmestuen ligger på første sal. Loungen åbner i december 2026.",
        "sv": "Bjorli Fjellkafe har öppet med kafé och värmestuga under liftens alla öppettider. Kaféet är bemannat och värmestugan ligger på andra våningen. Loungen öppnar i december 2026."
      },
      "phoneDisplay": "418 87 607",
      "phoneHref": "tel:+4741887607"
    },
    {
      "slug": "loftet",
      "visible": true,
      "translations": {
        "no": {
          "name": "Loftet",
          "shortDescription": "Loftet ligger i andre etasje i Bjorli Fjellkafe. Her kan det være bar, quiz, afterski, undervisning og andre arrangementer.",
          "description": "Loftet ligger i andre etasje i Bjorli Fjellkafe. Her kan det være bar, quiz, afterski, undervisning og andre arrangementer.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "en": {
          "name": "Loftet",
          "shortDescription": "Loftet is on the second floor of Bjorli Fjellkafe. It can host a bar, quiz nights, après-ski, teaching and other events.",
          "description": "Loftet is on the second floor of Bjorli Fjellkafe. It can host a bar, quiz nights, après-ski, teaching and other events.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "de": {
          "name": "Loftet",
          "shortDescription": "Loftet liegt im ersten Obergeschoss der Bjorli Fjellkafe. Hier kann es Bar, Quiz, Après-Ski, Unterricht und andere Veranstaltungen geben.",
          "description": "Loftet liegt im ersten Obergeschoss der Bjorli Fjellkafe. Hier kann es Bar, Quiz, Après-Ski, Unterricht und andere Veranstaltungen geben.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "nl": {
          "name": "Loftet",
          "shortDescription": "Loftet ligt op de eerste verdieping van Bjorli Fjellkafe. Hier kan een bar, quiz, après-ski, les of een ander evenement plaatsvinden.",
          "description": "Loftet ligt op de eerste verdieping van Bjorli Fjellkafe. Hier kan een bar, quiz, après-ski, les of een ander evenement plaatsvinden.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "da": {
          "name": "Loftet",
          "shortDescription": "Loftet ligger på første sal i Bjorli Fjellkafe. Her kan der være bar, quiz, afterski, undervisning og andre arrangementer.",
          "description": "Loftet ligger på første sal i Bjorli Fjellkafe. Her kan der være bar, quiz, afterski, undervisning og andre arrangementer.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "sv": {
          "name": "Loftet",
          "shortDescription": "Loftet ligger på andra våningen i Bjorli Fjellkafe. Här kan det vara bar, quiz, afterski, undervisning och andra evenemang.",
          "description": "Loftet ligger på andra våningen i Bjorli Fjellkafe. Här kan det vara bar, quiz, afterski, undervisning och andra evenemang.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        }
      },
      "images": [],
      "menuPdf": null,
      "menuPdfLanguages": [],
      "menu": [],
      "categories": [],
      "opening": {
        "weekly": [],
        "exceptions": []
      },
      "openingText": {
        "no": "",
        "en": "",
        "de": "",
        "nl": "",
        "da": "",
        "sv": ""
      },
      "phoneDisplay": "",
      "phoneHref": ""
    },
    {
      "slug": "heiskroa",
      "visible": true,
      "translations": {
        "no": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa videreføres som varmestue. Her kan du varme deg, vente på andre og ta en enkel pause i løpet av skidagen.",
          "description": "Heiskroa videreføres som varmestue. Her kan du varme deg, vente på andre og ta en enkel pause i løpet av skidagen.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "en": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa carries on as a warm-up room. Pop in to warm up, wait for the others or take a simple break during your ski day.",
          "description": "Heiskroa carries on as a warm-up room. Pop in to warm up, wait for the others or take a simple break during your ski day.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "de": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa bleibt als Wärmestube erhalten. Hier können Sie sich aufwärmen, auf andere warten und eine einfache Pause im Skitag einlegen.",
          "description": "Heiskroa bleibt als Wärmestube erhalten. Hier können Sie sich aufwärmen, auf andere warten und eine einfache Pause im Skitag einlegen.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "nl": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa blijft een opwarmruimte. Hier kun je opwarmen, op anderen wachten en een eenvoudige pauze nemen tijdens de skidag.",
          "description": "Heiskroa blijft een opwarmruimte. Hier kun je opwarmen, op anderen wachten en een eenvoudige pauze nemen tijdens de skidag.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "da": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa fortsætter som varmestue. Her kan du varme dig, vente på andre og tage en enkel pause i løpet af skidagen.",
          "description": "Heiskroa fortsætter som varmestue. Her kan du varme dig, vente på andre og tage en enkel pause i løpet af skidagen.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "sv": {
          "name": "Heiskroa",
          "shortDescription": "Heiskroa finns kvar som värmestuga. Här kan du värma dig, vänta på andra och ta en enkel paus under skiddagen.",
          "description": "Heiskroa finns kvar som värmestuga. Här kan du värma dig, vänta på andra och ta en enkel paus under skiddagen.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        }
      },
      "images": [
        {
          "id": "heiskroa",
          "source": "builtin:heiskroa",
          "alt": {
            "no": "Heiskroa ved skibakken på Bjorli med gjester på solterrassen.",
            "en": "Heiskroa by the ski slope in Bjorli, with guests on the sunny terrace.",
            "de": "Heiskroa an der Skipiste in Bjorli mit Gästen auf der sonnigen Terrasse.",
            "nl": "Heiskroa bij de skipiste in Bjorli, met gasten op het zonnige terras.",
            "da": "Heiskroa ved skipisten på Bjorli med gæster på den solrige terrasse.",
            "sv": "Heiskroa vid skidbacken i Bjorli med gäster på den soliga terrassen."
          }
        }
      ],
      "menuPdf": null,
      "menuPdfLanguages": [],
      "menu": [],
      "categories": [],
      "opening": {
        "weekly": [],
        "exceptions": []
      },
      "openingText": {
        "no": "",
        "en": "",
        "de": "",
        "nl": "",
        "da": "",
        "sv": ""
      },
      "phoneDisplay": "",
      "phoneHref": ""
    },
    {
      "slug": "fjellbua",
      "visible": true,
      "translations": {
        "no": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli er serveringen ved Fjellheisen. Åpning avhenger av forholdene.",
          "description": "Fjellbua – Bjorli er serveringen ved Fjellheisen. Åpning avhenger av forholdene.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "en": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli serves food and drink by Fjellheisen. Opening depends on conditions.",
          "description": "Fjellbua – Bjorli serves food and drink by Fjellheisen. Opening depends on conditions.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "de": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli ist die Gastronomie am Fjellheisen. Ob geöffnet ist, hängt von den Bedingungen ab.",
          "description": "Fjellbua – Bjorli ist die Gastronomie am Fjellheisen. Ob geöffnet ist, hängt von den Bedingungen ab.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "nl": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli is de horeca bij de Fjellheisen. Of het open is, hangt af van de omstandigheden.",
          "description": "Fjellbua – Bjorli is de horeca bij de Fjellheisen. Of het open is, hangt af van de omstandigheden.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "da": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli er serveringen ved Fjellheisen. Åbning afhænger af forholdene.",
          "description": "Fjellbua – Bjorli er serveringen ved Fjellheisen. Åbning afhænger af forholdene.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        },
        "sv": {
          "name": "Fjellbua – Bjorli",
          "shortDescription": "Fjellbua – Bjorli är serveringen vid Fjellheisen. Öppettiderna beror på förhållandena.",
          "description": "Fjellbua – Bjorli är serveringen vid Fjellheisen. Öppettiderna beror på förhållandena.",
          "practicalInfo": "",
          "location": "",
          "status": "approved"
        }
      },
      "images": [
        {
          "id": "fjellbua",
          "source": "builtin:fjellbua",
          "alt": {
            "no": "Fjellbua ved påstigningen til Fjellheisen på Bjorli",
            "en": "Fjellbua at the boarding point for Fjellheisen in Bjorli",
            "de": "Fjellbua an der Einstiegsstelle des Fjellheisen in Bjorli",
            "nl": "Fjellbua bij het instappunt van de Fjellheisen in Bjorli",
            "da": "Fjellbua ved påstigningen til Fjellheisen på Bjorli",
            "sv": "Fjellbua vid påstigningen till Fjellheisen i Bjorli"
          }
        }
      ],
      "menuPdf": null,
      "menuPdfLanguages": [],
      "menu": [],
      "categories": [],
      "opening": {
        "weekly": [],
        "exceptions": []
      },
      "openingText": {
        "no": "",
        "en": "",
        "de": "",
        "nl": "",
        "da": "",
        "sv": ""
      },
      "phoneDisplay": "",
      "phoneHref": ""
    }
  ]
}
$food_initial$,
 'published','import','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003',NULL,now()
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.event_submissions (
 id,title,summary,description,organizer,contact_name,email,start_date,location,category,categories,
 image_urls,language,consent_rights,consent_editing,status
) VALUES (
 '30000000-0000-4000-8000-000000000001','SYNTEST – arrangement uten virkelige data',
 'Kun for isolert tilgangstest.','Syntetisk arrangement som aldri skal publiseres.',
 'Syntetisk arrangør','Syntetisk testkontakt','submitter@example.com','2027-06-01','Syntetisk sted',
 'other',ARRAY['other'],'{}','no',true,true,'pending'
) ON CONFLICT (id) DO NOTHING;

-- Existing generated demo accounts are synthetic and are left untouched because
-- the seed role can insert auth rows but cannot delete them. Committed seeds
-- replace generated data in future drafts, so these rows are not replayed there.
